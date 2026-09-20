/** VS Code ColorThemeKind numbers: 1 Light, 2 Dark, 3 HighContrast, 4 HighContrastLight. */
export function chooseSparTheme(kind: number, currentTheme: string | undefined): string | undefined {
    if (currentTheme === 'Spar Dark' || currentTheme === 'Spar Light') {
        return undefined;
    }
    return kind === 1 || kind === 4 ? 'Spar Light' : 'Spar Dark';
}
