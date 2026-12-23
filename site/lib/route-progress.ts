export const ROUTE_KEY = 'ttheme-site-route'

const SLACK_MS = 500

export const ROUTE_SCRIPT = `(function(){var h=document.documentElement,f=requestAnimationFrame,d=function(){if(document.querySelector('work-opening'))return;f(function(){f(function(){if(h.dataset.arriving==='')h.dataset.arriving='done'})})},t=function(){try{var r=JSON.parse(sessionStorage.getItem('${ROUTE_KEY}')),e=performance.getEntriesByType('navigation')[0],n=Date.now(),o;if('arriving' in h.dataset)return;sessionStorage.removeItem('${ROUTE_KEY}');o=r&&Math.abs(n-r.nav-performance.now()+(e&&e.activationStart||0))<=${SLACK_MS};if(!o&&(!e||e.type!=='back_forward'))return;h.style.setProperty('--route-from',String(o&&r.at?n-r.at:0));h.dataset.arriving='';if(document.readyState==='loading')document.addEventListener('readystatechange',d,{once:true});else d()}catch(x){}};if(!window.navigation)return;if('onpagereveal' in window)addEventListener('pagereveal',t);else if(!document.prerendering)t()})()`
