//! NextAuth v4 session tokens: compact JWE, `alg=dir`, `enc=A256GCM`, with a
//! key derived from `NEXTAUTH_SECRET` (next-auth 4.24.15, `jwt/index.js`).

use aes_gcm::{
    Aes256Gcm, Nonce,
    aead::{Aead, KeyInit, Payload},
};
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use hkdf::Hkdf;
use serde::Deserialize;
use sha2::Sha256;

const KEY_INFO: &[u8] = b"NextAuth.js Generated Encryption Key";
const CLOCK_TOLERANCE_SECS: i64 = 15;

#[derive(Debug, Deserialize)]
pub(crate) struct SessionClaims {
    pub id: String,
    /// The name at sign-in, which the legacy activity log records.
    pub name: Option<String>,
    exp: i64,
}

#[derive(Deserialize)]
struct Header {
    alg: String,
    enc: String,
}

pub(crate) struct SessionKey(Aes256Gcm);

impl SessionKey {
    pub fn derive(secret: &[u8]) -> Option<Self> {
        let mut key = [0u8; 32];
        Hkdf::<Sha256>::new(Some(&[]), secret)
            .expand(KEY_INFO, &mut key)
            .ok()?;
        Aes256Gcm::new_from_slice(&key).ok().map(Self)
    }

    /// `None` for anything that is not a currently valid token.
    pub fn open(&self, token: &str, now: i64) -> Option<SessionClaims> {
        let parts: Vec<&str> = token.split('.').collect();
        let [protected, "", iv, ciphertext, tag] = parts[..] else {
            return None;
        };
        let b64 = |s: &str| URL_SAFE_NO_PAD.decode(s).ok();

        let header: Header = serde_json::from_slice(&b64(protected)?).ok()?;
        if header.alg != "dir" || header.enc != "A256GCM" {
            return None;
        }

        let nonce = Nonce::try_from(b64(iv)?.as_slice()).ok()?;
        let mut sealed = b64(ciphertext)?;
        let tag = b64(tag)?;
        // A shorter tag would weaken authentication.
        if tag.len() != 16 {
            return None;
        }
        sealed.extend(tag);

        let plain = self
            .0
            .decrypt(
                &nonce,
                Payload {
                    msg: &sealed,
                    aad: protected.as_bytes(),
                },
            )
            .ok()?;
        let claims: SessionClaims = serde_json::from_slice(&plain).ok()?;
        (claims.exp.saturating_add(CLOCK_TOLERANCE_SECS) > now).then_some(claims)
    }
}
