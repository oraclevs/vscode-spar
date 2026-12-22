export const REQUIRED_SERVER = { version: '0.6.4', build: 'intelligence-core-v6' } as const;

export interface ServerVersion {
    major: number;
    minor: number;
    patch: number;
    /** e.g. "intelligence-core-v6"; undefined when the server prints no build tag. */
    build?: string;
}

export interface Compatibility {
    ok: boolean;
    reason?: string;
}

/** Parses the output of `spar-ls --version`, e.g. "spar-ls 0.6.4 (intelligence-core-v6)". */
export function parseServerVersion(text: string): ServerVersion | undefined {
    const match = /spar-ls\s+(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?(?:\s*\(([^)]+)\))?/.exec(text);
    if (!match) {
        return undefined;
    }
    return {
        major: Number(match[1]),
        minor: Number(match[2]),
        patch: Number(match[3]),
        build: match[4]?.trim(),
    };
}

function compareVersion(a: ServerVersion, required: string): number {
    const [major, minor, patch] = required.split('.').map(Number);
    return a.major - major || a.minor - minor || a.patch - patch;
}

function buildNumber(build: string | undefined): number {
    const match = /intelligence-core-v(\d+)/.exec(build ?? '');
    return match ? Number(match[1]) : 0;
}

export function checkServerCompatibility(version: ServerVersion | undefined): Compatibility {
    if (!version) {
        return { ok: false, reason: 'could not read the spar-ls version' };
    }
    if (compareVersion(version, REQUIRED_SERVER.version) < 0) {
        return { ok: false, reason: `spar-ls ${version.major}.${version.minor}.${version.patch} is older than ${REQUIRED_SERVER.version}` };
    }
    if (buildNumber(version.build) < buildNumber(REQUIRED_SERVER.build)) {
        return { ok: false, reason: `spar-ls build ${version.build ?? '(none)'} predates ${REQUIRED_SERVER.build}` };
    }
    return { ok: true };
}
