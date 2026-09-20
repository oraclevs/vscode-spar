/**
 * Pure planning for applying the Spar palette to the user's settings, so the
 * merge rules are unit-testable without VS Code.
 *
 * Ownership rules: we only ever replace what we wrote ourselves and the user has
 * not edited since. A colour the user changed is theirs; other rules are untouched.
 */

export interface TextMateSettings {
    foreground?: string;
    fontStyle?: string;
}

export interface TextMateRule {
    name?: string;
    scope: string | string[];
    settings: TextMateSettings;
}

export interface Palette {
    semantic: Record<string, unknown>;
    textMate: TextMateRule[];
}

export interface SemanticSetting {
    rules?: Record<string, unknown>;
    [key: string]: unknown;
}

export interface TextMateSetting {
    textMateRules?: TextMateRule[];
    [key: string]: unknown;
}

export interface Existing {
    semantic: SemanticSetting | undefined;
    textMate: TextMateSetting | undefined;
}

export interface Written {
    semantic: Record<string, unknown>;
    textMate: Record<string, TextMateSettings>;
}

export interface Plan {
    semantic: SemanticSetting;
    textMate: TextMateSetting;
    written: Written;
}

export const OWNED_PREFIX = 'spar:';

/** VS Code ColorThemeKind: 1 Light, 2 Dark, 3 HighContrast, 4 HighContrastLight. */
export function paletteKindFor(kind: number): 'dark' | 'light' {
    return kind === 1 || kind === 4 ? 'light' : 'dark';
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function withoutOwned(existing: Existing, lastWritten: Written | undefined) {
    const rules: Record<string, unknown> = { ...(existing.semantic?.rules ?? {}) };
    for (const [key, value] of Object.entries(lastWritten?.semantic ?? {})) {
        if (key in rules && same(rules[key], value)) {
            delete rules[key];
        }
    }
    const kept: TextMateRule[] = [];
    const customised = new Set<string>();
    for (const rule of existing.textMate?.textMateRules ?? []) {
        const owned = rule.name?.startsWith(OWNED_PREFIX) ? lastWritten?.textMate[rule.name] : undefined;
        if (rule.name?.startsWith(OWNED_PREFIX)) {
            if (owned && same(rule.settings, owned)) {
                continue; // ours and unmodified: will be re-added from the new palette
            }
            customised.add(rule.name);
        }
        kept.push(rule);
    }
    return { rules, kept, customised };
}

export function planColorUpdate(palette: Palette, existing: Existing, lastWritten: Written | undefined): Plan {
    const { rules, kept, customised } = withoutOwned(existing, lastWritten);
    const written: Written = { semantic: {}, textMate: {} };

    for (const [key, value] of Object.entries(palette.semantic)) {
        if (!(key in rules)) {
            rules[key] = value;
            written.semantic[key] = value;
        }
    }
    const added: TextMateRule[] = [];
    for (const rule of palette.textMate) {
        if (rule.name && customised.has(rule.name)) {
            continue;
        }
        added.push(rule);
        if (rule.name) {
            written.textMate[rule.name] = rule.settings;
        }
    }
    return {
        semantic: { ...(existing.semantic ?? {}), rules },
        textMate: { ...(existing.textMate ?? {}), textMateRules: [...kept, ...added] },
        written,
    };
}

export function planColorReset(existing: Existing, lastWritten: Written | undefined): { semantic: SemanticSetting; textMate: TextMateSetting } {
    const { rules, kept } = withoutOwned(existing, lastWritten);
    return {
        semantic: { ...(existing.semantic ?? {}), rules },
        textMate: { ...(existing.textMate ?? {}), textMateRules: kept },
    };
}
