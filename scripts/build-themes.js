const fs = require('fs');
const path = require('path');

const THEMES_DIR = path.join(__dirname, '..', 'themes');
const PACKAGE_JSON_PATH = path.join(__dirname, '..', 'package.json');

function isDark(hex) {
    if (!hex) return true;
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(c => c+c).join('');
    if (hex.startsWith('rgb')) return true; // simplified
    const r = parseInt(hex.substring(0,2), 16) || 0;
    const g = parseInt(hex.substring(2,4), 16) || 0;
    const b = parseInt(hex.substring(4,6), 16) || 0;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return luma < 128;
}

function generateThemeJson(name, colors) {
    const isDarkTheme = isDark(colors.bg);
    
    const bgColor = colors.bg || '#323437';
    const mainColor = colors.main || '#e2b714';
    const subColor = colors.sub || '#646669';
    const subAltColor = colors.subAlt || subColor;
    const textColor = colors.text || '#d1d0c5';

    function addOpacity(hex, opacity) {
        if (!hex.startsWith('#')) return hex;
        let c = hex.substring(1);
        if (c.length === 3) c = c.split('').map(x => x+x).join('');
        if (c.length === 8) c = c.substring(0, 6);
        return '#' + c + opacity;
    }
    const caretColor = colors.caret || mainColor;
    const errorColor = colors.error || '#ca4754';
    const errorExtraColor = colors.errorExtra || '#7e2a33';

    return {
        "$schema": "vscode://schemas/color-theme",
        "name": `Monkeytype - ${name}`,
        "type": isDarkTheme ? "dark" : "light",
        "colors": {
            "editor.background": bgColor,
            "editor.foreground": textColor,
            "activityBar.background": bgColor,
            "activityBar.foreground": mainColor,
            "sideBar.background": bgColor,
            "sideBarTitle.foreground": subColor,
            "statusBar.background": mainColor,
            "statusBar.foreground": bgColor,
            "terminal.background": bgColor,
            "terminal.foreground": textColor,
            "titleBar.activeBackground": bgColor,
            "titleBar.activeForeground": textColor,
            "activityBarBadge.background": mainColor,
            "activityBarBadge.foreground": bgColor,
            "editorCursor.foreground": caretColor,
            "editorError.foreground": errorColor,
            "editorWarning.foreground": errorExtraColor,
            "tab.activeBackground": bgColor,
            "tab.activeForeground": mainColor,
            "tab.inactiveBackground": bgColor,
            "tab.inactiveForeground": subColor,
            "panel.background": bgColor,
            "panelTitle.activeForeground": mainColor,
            "editorLineNumber.foreground": addOpacity(textColor, '66'),
            "editorLineNumber.activeForeground": mainColor,
            "editorIndentGuide.background": addOpacity(subColor, '66'),
            "editorIndentGuide.activeBackground": subColor,
            "editorWidget.background": bgColor,
            "editorWidget.border": subColor,
            "editorHoverWidget.background": bgColor,
            "editorHoverWidget.border": subColor,
            "editorHoverWidget.foreground": textColor,
            "editorSuggestWidget.background": bgColor,
            "editorSuggestWidget.border": subColor,
            "editorSuggestWidget.foreground": textColor,
            "editorSuggestWidget.highlightForeground": mainColor,
            "editorSuggestWidget.selectedBackground": addOpacity(subColor, '40')
        },
        "tokenColors": [
            {
                "scope": ["comment", "punctuation.definition.comment"],
                "settings": {
                    "foreground": subColor,
                    "fontStyle": "italic"
                }
            },
            {
                "scope": ["keyword", "storage", "variable.language"],
                "settings": {
                    "foreground": mainColor,
                    "fontStyle": "bold"
                }
            },
            {
                "scope": ["string", "punctuation.definition.string"],
                "settings": {
                    "foreground": textColor
                }
            },
            {
                "scope": ["entity.name.function", "support.function", "meta.function-call"],
                "settings": {
                    "foreground": mainColor
                }
            },
            {
                "scope": ["entity.name.type", "entity.other.inherited-class", "support.class"],
                "settings": {
                    "foreground": mainColor
                }
            },
            {
                "scope": ["variable", "entity.name.variable", "variable.parameter", "variable.other"],
                "settings": {
                    "foreground": textColor
                }
            },
            {
                "scope": ["constant.numeric", "constant.character", "constant.escape"],
                "settings": {
                    "foreground": errorColor
                }
            },
            {
                "scope": ["keyword.operator", "punctuation"],
                "settings": {
                    "foreground": subColor
                }
            }
        ]
    };
}

async function main() {
    console.log('Fetching themes.ts from GitHub...');
    try {
        const response = await fetch('https://raw.githubusercontent.com/monkeytypegame/monkeytype/master/frontend/src/ts/constants/themes.ts');
        
        if (!response.ok) {
            throw new Error(`Failed to fetch themes file: ${response.statusText}`);
        }

        const tsContent = await response.text();
        
        const match = tsContent.match(/export const themes: Record<ThemeName, Theme> = (\{[\s\S]*?\});/);
        if (!match) {
            throw new Error('Could not parse themes.ts format');
        }
        
        const objStr = match[1];
        const themesObj = new Function(`return ${objStr}`)();
        const themes = Object.entries(themesObj);
        
        console.log(`Found ${themes.length} themes. Generating JSON themes...`);

        if (!fs.existsSync(THEMES_DIR)) {
            fs.mkdirSync(THEMES_DIR, { recursive: true });
        }

        const contributesThemes = [];
        let count = 0;
        
        for (const [themeId, colors] of themes) {
            const displayName = themeId.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
            
            const themeObj = generateThemeJson(displayName, colors);
            
            const outPath = path.join(THEMES_DIR, `${themeId}-color-theme.json`);
            fs.writeFileSync(outPath, JSON.stringify(themeObj, null, 2));
            
            contributesThemes.push({
                "label": `Monkeytype - ${displayName}`,
                "uiTheme": themeObj.type === 'dark' ? "vs-dark" : "vs",
                "path": `./themes/${themeId}-color-theme.json`
            });

            count++;
            if (count % 20 === 0) console.log(`Processed ${count} themes...`);
        }

        console.log(`Successfully generated ${count} themes. Updating package.json...`);

        const packageJson = JSON.parse(fs.readFileSync(PACKAGE_JSON_PATH, 'utf-8'));
        packageJson.engines = { "vscode": "^1.60.0" };
        packageJson.contributes.themes = contributesThemes;
        fs.writeFileSync(PACKAGE_JSON_PATH, JSON.stringify(packageJson, null, 2));

        console.log('Done!');
    } catch (e) {
        console.error('Error building themes:', e);
    }
}

main();
