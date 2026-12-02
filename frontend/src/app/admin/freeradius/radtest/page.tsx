'use client';

import { useState } from 'react';
import { useTranslation } from '@/hooks/useTranslation';
import { Play, Loader2, CheckCircle, XCircle, Key, User, Server, Shield, Terminal, Copy, Clock } from 'lucide-react';
import { useToast } from '@/components/cyberpunk/CyberToast';
import { useApiMutation } from '@/lib/api/hooks';

interface RadTestResult {
    success: boolean;
    responseCode: string;
    responseType: string;
    duration: number;
    attributes: { name: string; value: string }[];
    rawOutput: string;
}

export default function RadTestPage() {
    const { t } = useTranslation();
  const { addToast } = useToast();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [nasIP, setNasIP] = useState('127.0.0.1');
    const [nasPort, setNasPort] = useState('1812');
    const [secret, setSecret] = useState('testing123');
    const [result, setResult] = useState<RadTestResult | null>(null);
    const [showRaw, setShowRaw] = useState(false);

    // ─── React Query: RadTest mutation ──────────────────────────────────────────
    const radtestMutation = useApiMutation<{ result: RadTestResult; error?: string }, { username: string; password: string; nasIP: string; nasPort: number; secret: string }>('/api/freeradius/radtest', {
        method: 'POST',
    });
    const testing = radtestMutation.isPending;

    const handleTest = async () => {
        if (!username || !password) {
            addToast({ type: 'warning', title: t('radius.requiredFields'), description: 'Please enter username and password' });
            return;
        }

        setResult(null);

        try {
            const data = await radtestMutation.mutateAsync({
                username,
                password,
                nasIP,
                nasPort: parseInt(nasPort, 10),
                secret
            });

            setResult(data.result);
        } catch (error: unknown) {
            addToast({ type: 'error', title: t('common.error'), description: (error instanceof Error ? error.message : String(error)) || 'Failed to run radtest' });
        }
    };

    const copyRawOutput = () => {
        if (result?.rawOutput) {
            navigator.clipboard.writeText(result.rawOutput);
            addToast({ type: 'success', title: 'Copied!', duration: 1500 });
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-[1.375rem] sm:text-2xl font-bold text-foreground flex items-center gap-3 tracking-tight">
                    <span aria-hidden className="ao-gradient-primary hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_6px_16px_-6px_rgb(70_95_255/0.55)] sm:inline-flex"><Shield className="h-5 w-5" /></span>
                    {t('radius.radTestTitle')}
                </h1>
                <p className="text-sm text-muted-foreground mt-1">
                    {t('radius.radTestSubtitle')}
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Test Form */}
                <div className="ao-card p-6">
                    <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                        <Key className="w-5 h-5 text-primary" />
                        {t('radius.authTest')}
                    </h2>

                    <div className="space-y-4">
                        {/* Username */}
                        <div>
                            <label className="block text-sm font-medium text-foreground mb-1.5">
                                <User className="w-4 h-4 inline mr-1" />
                                {t('radius.username')}
                            </label>
                            <input
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="Enter PPPoE username"
                                className="w-full px-4 py-2.5 bg-card border border-border rounded-[10px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-4 focus:ring-primary/15 focus:border-primary hover:border-primary/40"
                            />
                        </div>

                        {/* Password */}
                        <div>
                            <label className="block text-sm font-medium text-foreground mb-1.5">
                                <Key className="w-4 h-4 inline mr-1" />
                                {t('radius.password')}
                            </label>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Enter password"
                                className="w-full px-4 py-2.5 bg-card border border-border rounded-[10px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-4 focus:ring-primary/15 focus:border-primary hover:border-primary/40"
                            />
                        </div>

                        {/* NAS IP */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-foreground mb-1.5">
                                    <Server className="w-4 h-4 inline mr-1" />
                                    {t('radius.nasIp')}
                                </label>
                                <input
                                    type="text"
                                    value={nasIP}
                                    onChange={(e) => setNasIP(e.target.value)}
                                    placeholder="127.0.0.1"
                                    className="w-full px-4 py-2.5 bg-card border border-border rounded-[10px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-4 focus:ring-primary/15 focus:border-primary hover:border-primary/40"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground mb-1.5">
                                    {t('radius.port')}
                                </label>
                                <input
                                    type="text"
                                    value={nasPort}
                                    onChange={(e) => setNasPort(e.target.value)}
                                    placeholder="1812"
                                    className="w-full px-4 py-2.5 bg-card border border-border rounded-[10px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-4 focus:ring-primary/15 focus:border-primary hover:border-primary/40"
                                />
                            </div>
                        </div>

                        {/* Secret */}
                        <div>
                            <label className="block text-sm font-medium text-foreground mb-1.5">
                                <Shield className="w-4 h-4 inline mr-1" />
                                {t('radius.sharedSecret')}
                            </label>
                            <input
                                type="password"
                                value={secret}
                                onChange={(e) => setSecret(e.target.value)}
                                placeholder="NAS shared secret"
                                className="w-full px-4 py-2.5 bg-card border border-border rounded-[10px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-4 focus:ring-primary/15 focus:border-primary hover:border-primary/40"
                            />
                            <p className="text-xs text-muted-foreground mt-1">
                                {t('radius.secretHint')}
                            </p>
                        </div>

                        {/* Test Button */}
                        <button
                            onClick={handleTest}
                            disabled={testing}
                            className="w-full flex items-center justify-center gap-2 px-4 py-3 ao-gradient-primary hover:brightness-110 text-white font-medium rounded-xl transition-colors disabled:opacity-50"
                        >
                            {testing ? (
                                <>
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    {t('radius.testing')}
                                </>
                            ) : (
                                <>
                                    <Play className="w-5 h-5" />
                                    {t('radius.runTest')}
                                </>
                            )}
                        </button>
                    </div>
                </div>

                {/* Results */}
                <div className="ao-card overflow-hidden">
                    <div className="p-4 border-b border-border flex items-center justify-between">
                        <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                            <Terminal className="w-5 h-5 text-primary" />
                            {t('radius.testResult')}
                        </h2>
                        {result && (
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => setShowRaw(!showRaw)}
                                    className="text-xs text-primary hover:underline"
                                >
                                    {showRaw ? 'Show Parsed' : 'Show Raw'}
                                </button>
                                <button
                                    onClick={copyRawOutput}
                                    className="p-1.5 hover:bg-muted rounded transition-colors"
                                    title={t('radius.copy')}
                                >
                                    <Copy className="w-4 h-4 text-muted-foreground" />
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="p-4 min-h-[300px]">
                        {!result ? (
                            <div className="flex flex-col items-center justify-center h-full text-center py-12">
                                <Shield className="w-12 h-12 text-muted-foreground/50 mb-3" />
                                <p className="text-sm text-muted-foreground">
                                    Run a test to see results here
                                </p>
                            </div>
                        ) : showRaw ? (
                            <pre className="text-xs font-mono text-foreground bg-muted/50 p-4 rounded-lg overflow-x-auto whitespace-pre-wrap">
                                {result.rawOutput}
                            </pre>
                        ) : (
                            <div className="space-y-4">
                                {/* Status */}
                                <div className={`flex items-center gap-3 p-4 rounded-lg ${result.success ? 'bg-green-500/10' : 'bg-red-500/10'
                                    }`}>
                                    {result.success ? (
                                        <CheckCircle className="w-8 h-8 text-green-500" />
                                    ) : (
                                        <XCircle className="w-8 h-8 text-red-500" />
                                    )}
                                    <div>
                                        <p className={`font-bold ${result.success ? 'text-green-600' : 'text-red-600'}`}>
                                            {result.responseType}
                                        </p>
                                        <p className="text-sm text-muted-foreground">
                                            Response code: {result.responseCode}
                                        </p>
                                    </div>
                                </div>

                                {/* Duration */}
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <Clock className="w-4 h-4" />
                                    Response time: {result.duration}ms
                                </div>

                                {/* Attributes */}
                                {result.attributes && result.attributes.length > 0 && (
                                    <div>
                                        <h3 className="text-sm font-medium text-foreground mb-2">
                                            {t('radius.replyAttributes')}
                                        </h3>
                                        <div className="space-y-1">
                                            {result.attributes.map((attr, idx) => (
                                                <div key={idx} className="flex justify-between text-xs py-1.5 px-3 bg-muted/50 rounded">
                                                    <span className="text-primary font-mono">{attr.name}</span>
                                                    <span className="text-foreground font-mono">{attr.value}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Command Help */}
            <div className="ao-card p-6">
                <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-primary" />
                    {t('radius.manualCommand')}
                </h3>
                <code className="block text-xs font-mono bg-muted/50 p-3 rounded-lg text-muted-foreground overflow-x-auto">
                    radtest {username || '<username>'} {password ? '****' : '<password>'} {nasIP}:{nasPort} 0 {secret || '<secret>'}
                </code>
            </div>
        </div>
    );
}
