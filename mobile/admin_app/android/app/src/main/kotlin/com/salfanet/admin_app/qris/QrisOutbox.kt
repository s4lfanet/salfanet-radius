package com.salfanet.admin_app.qris

import android.content.Context
import android.content.SharedPreferences
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Antrean kirim pembayaran ke server. Disimpan dulu baru dikirim, jadi tidak
 * hilang bila Android mematikan aplikasi di tengah pengiriman. Dipakai listener
 * dan watchdog.
 */
object QrisOutbox {
    private const val TAG = "QrisListener"
    private const val MAX_AGE_MS = 24 * 60 * 60 * 1000L
    private val lock = Any()
    private val sending = AtomicBoolean(false)

    private fun read(prefs: SharedPreferences): List<JSONObject> = try {
        val q = JSONArray(prefs.getString(QrisNotificationListener.PREF_QUEUE, "[]") ?: "[]")
        (0 until q.length()).map { q.getJSONObject(it) }
    } catch (_: Exception) { emptyList() }

    private fun write(prefs: SharedPreferences, items: List<JSONObject>) {
        prefs.edit().putString(QrisNotificationListener.PREF_QUEUE, JSONArray(items).toString()).commit()
    }

    private fun keyOf(e: JSONObject) = "${e.optInt("amount")}|${e.optLong("at")}|${e.optString("raw")}"

    fun size(prefs: SharedPreferences) = synchronized(lock) { read(prefs).size }

    fun add(prefs: SharedPreferences, amount: Int, sourceApp: String, rawText: String, postedAt: Long) = synchronized(lock) {
        val entry = JSONObject().put("amount", amount).put("app", sourceApp).put("raw", rawText).put("at", postedAt)
        val items = read(prefs)
        if (items.none { keyOf(it) == keyOf(entry) }) write(prefs, items + entry)
    }

    /** Kirim semua yang menunggu. Jangan dipanggil di main thread. */
    fun flush(context: Context) {
        val prefs = context.getSharedPreferences(QrisNotificationListener.PREFS_NAME, Context.MODE_PRIVATE)
        val serverUrl = prefs.getString(QrisNotificationListener.PREF_SERVER_URL, "") ?: ""
        val deviceKey = prefs.getString(QrisNotificationListener.PREF_DEVICE_KEY, "") ?: ""
        val secret = prefs.getString(QrisNotificationListener.PREF_DEVICE_SECRET, "") ?: ""
        if (serverUrl.isEmpty() || deviceKey.isEmpty() || secret.isEmpty()) return
        if (!sending.compareAndSet(false, true)) return
        try {
            val tried = mutableSetOf<String>()
            while (true) {
                val next = synchronized(lock) { read(prefs).firstOrNull { keyOf(it) !in tried } } ?: break
                tried.add(keyOf(next))
                val expired = System.currentTimeMillis() - next.optLong("at") > MAX_AGE_MS
                val done = if (expired) true else send(prefs, serverUrl, deviceKey, secret, next) ?: break
                if (done) synchronized(lock) { write(prefs, read(prefs).filter { keyOf(it) != keyOf(next) }) }
            }
        } finally {
            sending.set(false)
        }
    }

    /** true: server memberi jawaban final; false: coba lagi nanti; null: server tidak terjangkau. */
    private fun send(prefs: SharedPreferences, serverUrl: String, deviceKey: String, secret: String, item: JSONObject): Boolean? {
        val amount = item.optInt("amount")
        fun report(message: String) = prefs.edit().putString(QrisNotificationListener.PREF_DEBUG_LAST_RESULT, message).apply()
        return try {
            val conn = URL(serverUrl).openConnection() as HttpURLConnection
            conn.apply {
                requestMethod  = "POST"
                connectTimeout = 15_000
                readTimeout    = 15_000
                doOutput       = true
                setRequestProperty("Content-Type", "application/json; charset=utf-8")
                setRequestProperty("Accept", "application/json")
                setRequestProperty("X-QRIS-Client", "SalfanetAndroid/3.2")
            }
            // Signed fresh on every attempt: the server only accepts a
            // timestamp within 5 minutes and each nonce once.
            val now = System.currentTimeMillis()
            val ts = now / 1000
            val nonce = java.util.UUID.randomUUID().toString().replace("-", "")
            val mac = javax.crypto.Mac.getInstance("HmacSHA256")
            mac.init(javax.crypto.spec.SecretKeySpec(secret.toByteArray(Charsets.UTF_8), "HmacSHA256"))
            val sig = mac.doFinal("$deviceKey|$amount|$ts|$nonce".toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }
            val payload = JSONObject().apply {
                put("device_key", deviceKey)
                put("amount",     amount)
                put("source_app", item.optString("app"))
                put("raw_text",   item.optString("raw"))
                // Umur notifikasi, bukan jam HP: server mencocokkan tagihan
                // yang berlaku saat uang masuk walau terkirimnya terlambat.
                put("age_seconds", maxOf(0L, (now - item.optLong("at", now)) / 1000))
                put("timestamp",  ts)
                put("nonce",      nonce)
                put("signature",  sig)
            }
            conn.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
            val code = conn.responseCode
            val response = (if (code in 200..299) conn.inputStream else conn.errorStream)?.bufferedReader()?.readText() ?: ""
            conn.disconnect()
            Log.i(TAG, "Server [$code]: $response")
            val json = try { JSONObject(response) } catch (_: Exception) { JSONObject() }
            // 401: kunci atau jam HP salah, bisa dibetulkan; pembayarannya disimpan.
            if (code >= 500 || code == 429 || code == 401) {
                report(
                    if (code == 401) "Ditolak server: ${json.optString("error", "kunci tidak cocok")}. Rp$amount disimpan."
                    else "Server sibuk (HTTP $code), Rp$amount dikirim ulang otomatis",
                )
                false
            } else {
                report(
                    if (json.optBoolean("success")) "TERCATAT: Rp$amount lunas di server"
                    else "Server: " + json.optString("error", "HTTP $code"),
                )
                true
            }
        } catch (e: Exception) {
            Log.e(TAG, "Gagal kirim ke server: ${e.message}")
            report("Offline: Rp$amount diantrikan, dikirim ulang otomatis")
            null
        }
    }
}
