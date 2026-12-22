export const LEAST_PAGE = 56

export const LEAST_AREA = 28

export const BAR_SCRIPT = `(function(){var a=[],i,b,v,y,t,s,h,l=document.querySelectorAll('scroll-bar');for(i=0;i<l.length;i++){b=l[i];y=b.dataset.orientation!=='horizontal';v=b.hasAttribute('data-page')?document.documentElement:b.parentElement.firstElementChild;t=y?b.clientHeight:b.clientWidth;s=y?v.clientHeight:v.clientWidth;h=y?v.scrollHeight:v.scrollWidth;if(t>0&&h-s>1)a.push([b,t,Math.max(b.hasAttribute('data-page')?${LEAST_PAGE}:${LEAST_AREA},Math.round(t*s/h))])}for(i=0;i<a.length;i++){a[i][0].style.setProperty('--track',a[i][1]+'px');a[i][0].style.setProperty('--size',a[i][2]+'px');a[i][0].dataset.on=''}})()`

export function tick(name: string, [, tone = 'var(--faint-foreground)']: readonly string[]) {
  return { 'data-tick': name, style: `--tick:${tone}` }
}
