import { json } from '@/lib/render'

const LEAVE_PX = 3

const REACH_PX = 24

const INPUTS = ['wheel', 'touchstart', 'pointerdown', 'pointermove', 'keydown']

export const TOP_SCRIPT = `(function(){var h=document.documentElement,e=${json(INPUTS)},i,l=scrollY,o=true,t=function(v){if(v&&v.target!==document)return;var y=scrollY;if(y<${LEAVE_PX})o=true;else if(y>=${REACH_PX}||y>l)o=false;else if(y<l)o=true;l=y;if(h.hasAttribute('data-top')===o)return;if(v)requestAnimationFrame(w);else w()},w=function(){h.toggleAttribute('data-top',o)},s=function(){delete h.dataset.still;for(i=0;i<e.length;i++)removeEventListener(e[i],s,true)};h.dataset.still='';t();addEventListener('scroll',t,{capture:true,passive:true});for(i=0;i<e.length;i++)addEventListener(e[i],s,{capture:true,passive:true})})()`
