import { DEFAULT_ACCENT, THEME_ACCENTS } from './accents';
import {
  DARK_QUERY,
  DEFAULT_MODE,
  THEME_ACCENT_KEY,
  THEME_MODE_KEY,
  THEME_SCOPED_PREFIX,
  THEME_SCOPE_KEY,
} from './themeStorage';

/**
 * Inline script for `<head>` that sets `data-theme`, `data-accent` and `color-scheme` before the
 * first paint, so a reload never flashes the wrong theme. Same keys and rules as `themeStorage`:
 * the signed-in user + shop's choice when there is one, else the device-wide one, else Dark / Navy.
 */
export const THEME_PRE_PAINT_SCRIPT = `(function(){try{
var s=window.localStorage,sc=s.getItem(${JSON.stringify(THEME_SCOPE_KEY)}),m=null,a=null;
if(sc){try{var j=JSON.parse(s.getItem(${JSON.stringify(
  THEME_SCOPED_PREFIX,
)}+sc)||'null');if(j){m=j.mode;a=j.accent;}}catch(e){}}
else{m=s.getItem(${JSON.stringify(THEME_MODE_KEY)});a=s.getItem(${JSON.stringify(
  THEME_ACCENT_KEY,
)});}
if(m!=='light'&&m!=='dark'&&m!=='system'){m=${JSON.stringify(DEFAULT_MODE)};}
if(${JSON.stringify(THEME_ACCENTS.map((accent) => accent.id))}.indexOf(a)<0){a=${JSON.stringify(
  DEFAULT_ACCENT,
)};}
var t=m==='system'?(window.matchMedia(${JSON.stringify(DARK_QUERY)}).matches?'dark':'light'):m;
var r=document.documentElement;r.setAttribute('data-theme',t);r.setAttribute('data-accent',a);r.style.colorScheme=t;
}catch(e){}})();`;
