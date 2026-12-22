export const UNSELECTED = 'data-unselected'

export const SELECTED = 'data-has-selection'

export const SELECTION_SCRIPT = `(function(){try{var h=document.documentElement,o=function(){if(!h.hasAttribute('${UNSELECTED}'))return;h.removeAttribute('${UNSELECTED}');h.setAttribute('${SELECTED}','')};if(!navigator.userAgentData||performance.getEntriesByType('navigation')[0].name.indexOf(':~:')>=0)return;h.setAttribute('${UNSELECTED}','');addEventListener('selectstart',o,true);addEventListener('select',o,true);document.addEventListener('selectionchange',function(){if(!getSelection().isCollapsed)o()})}catch(e){}})()`
