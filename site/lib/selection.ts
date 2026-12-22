export const UNSELECTED = 'data-unselected'

export const SELECTED = 'data-has-selection'

export const SELECTION_SCRIPT = `(function(){try{var h=document.documentElement,p=false,o=function(){if(!h.hasAttribute('${UNSELECTED}'))return;h.removeAttribute('${UNSELECTED}');h.setAttribute('${SELECTED}','')};if(!navigator.userAgentData||performance.getEntriesByType('navigation')[0].name.indexOf(':~:')>=0)return;h.setAttribute('${UNSELECTED}','');addEventListener('mousedown',function(e){p=e.button===0&&e.detail<2&&!e.shiftKey&&!e.ctrlKey;setTimeout(function(){p=false})},true);addEventListener('selectstart',function(){if(!p)return o();addEventListener('mousemove',function(e){if(e.buttons&1)o()},{capture:true,once:true})},true);addEventListener('select',o,true);document.addEventListener('selectionchange',function(){if(!getSelection().isCollapsed)o()})}catch(e){}})()`
