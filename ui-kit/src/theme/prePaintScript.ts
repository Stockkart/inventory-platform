import { DEFAULT_ACCENT, THEME_ACCENTS } from './accents';
import { DARK_QUERY, LEGACY_THEME_KEY, THEME_ACCENT_KEY, THEME_MODE_KEY } from './themeStorage';

/**
 * Inline script for `<head>` that sets `data-theme`, `data-accent` and `color-scheme` before the
 * first paint, so a reload never flashes the wrong theme. Same keys and rules as `themeStorage`.
 */
export const THEME_PRE_PAINT_SCRIPT = `(function(){try{
var s=window.localStorage,m=s.getItem(${JSON.stringify(
  THEME_MODE_KEY,
)}),a=s.getItem(${JSON.stringify(THEME_ACCENT_KEY)});
if(m!=='light'&&m!=='dark'&&m!=='system'){var l=s.getItem(${JSON.stringify(
  LEGACY_THEME_KEY,
)});m=(l==='light'||l==='dark')?l:'system';}
if(${JSON.stringify(THEME_ACCENTS.map((accent) => accent.id))}.indexOf(a)<0){a=${JSON.stringify(
  DEFAULT_ACCENT,
)};}
var t=m==='system'?(window.matchMedia(${JSON.stringify(DARK_QUERY)}).matches?'dark':'light'):m;
var r=document.documentElement;r.setAttribute('data-theme',t);r.setAttribute('data-accent',a);r.style.colorScheme=t;
}catch(e){}})();`;
