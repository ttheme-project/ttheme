declare -ga TTHEME_BG_POSITIONS=(top-left top-center top-right center-left center center-right bottom-left bottom-center bottom-right)
declare -gi TTHEME_BG_JOB=0 TTHEME_BG_ASKED=0
declare -g TTHEME_BG_JOBKEY='' TTHEME_BG_NOTE='Loading the background'
declare -ga TTHEME_BG_WANT=()
declare -gA TTHEME_BG_FAILED=()

__tt_within() { [[ $1 == +([0-9]) ]] && (( 10#$1 >= $2 && 10#$1 <= $3 )); }

__tt_milli() {
  local part=${1#*.}
  [[ $1 == *.* ]] || part=''
  part=${part}000
  REPLY=$(( 10#${1%%.*}0 * 100 + 10#${part:0:3} ))
}

__tt_bg_file() {
  REPLY=${1//@/--}
  REPLY=${REPLY//\//--}
}

__tt_bg_ask() {
  local key=$1
  shift
  __tt_bg_reap
  if (( TTHEME_BG_JOB )) && [[ $key == "$TTHEME_BG_JOBKEY" ]]; then
    TTHEME_BG_WANT=()
    return 0
  fi
  TTHEME_BG_WANT=("$key" "$@") TTHEME_BG_ASKED=${EPOCHREALTIME/[.,]}
  msg=$TTHEME_BG_NOTE msgt=500
  (( TTHEME_BG_JOB )) || [[ -n $pvjob ]] || __tt_bg_start
  return 0
}

__tt_bg_start() {
  local -a run=("${TTHEME_BG_WANT[@]:1}")
  TTHEME_BG_JOBKEY=${TTHEME_BG_WANT[0]} TTHEME_BG_WANT=()
  { "${run[@]}" < /dev/null > /dev/null 2>&1 & } 2> /dev/null
  TTHEME_BG_JOB=$!
  disown "$!" 2> /dev/null
}

__tt_bg_reap() {
  (( TTHEME_BG_JOB )) && ! kill -0 "$TTHEME_BG_JOB" 2> /dev/null || return 1
  __tt_bg_ended
}

__tt_bg_ended() {
  local key=$TTHEME_BG_JOBKEY
  TTHEME_BG_JOB=0 TTHEME_BG_JOBKEY=''
  __tt_bg_done "$key"
  return 0
}

__tt_bg_done() { bgname=''; }

__tt_bg_settle() {
  local -i end
  __tt_pv_behind_wait
  TTHEME_BG_WANT=()
  (( TTHEME_BG_JOB )) || return 0
  end=$(( ${EPOCHREALTIME/[.,]} + 3000000 ))
  while kill -0 "$TTHEME_BG_JOB" 2> /dev/null; do
    (( ${EPOCHREALTIME/[.,]} < end )) || { kill "$TTHEME_BG_JOB" 2> /dev/null; break; }
    __tt_nap 0.01
  done
  __tt_bg_ended
  __tt_bg_quiet
  return 0
}

__tt_bg_quiet() {
  [[ $msg != "$TTHEME_BG_NOTE" ]] || msg='' msgt=0
  return 0
}

__tt_pv_bg_busy() { (( TTHEME_BG_JOB || ${#TTHEME_BG_WANT[@]} )); }

__tt_pv_bg_poll() {
  __tt_pv_bg_busy || return 1
  local -i done=1
  ! __tt_bg_reap || done=0
  (( ! TTHEME_BG_JOB && ${#TTHEME_BG_WANT[@]} && ${EPOCHREALTIME/[.,]} - TTHEME_BG_ASKED >= 150000 )) && [[ -z $pvjob ]] && __tt_bg_start
  ! __tt_pv_bg_busy || return $done
  __tt_bg_quiet
  return 0
}

__tt_bg_saved() {
  __tt_pictured "$@"
  __tt_bg_refresh "$@"
  return 0
}

__tt_bg_refresh() { :; }

__tt_bg_lasting() { :; }

__tt_bg_wipe() { REPLY=$'\e_Ga=d,d=A,q=2\e\\'; }

__tt_bg_frame() {
  local -i iw=$1 ih=$2 W=$3 H=$4 s=$5 ax=$(( ($6 - 1) % 3 )) ay=$(( ($6 - 1) / 3 )) f=${8:--1} wide dw dh ox oy
  wide=$(( W * ih >= H * iw ))
  [[ $7 != contain ]] || wide=$(( ! wide ))
  if (( wide )); then
    dw=$(( s * W / 100 )) dh=$(( s * W * ih / (100 * iw) ))
  else
    dh=$(( s * H / 100 )) dw=$(( s * H * iw / (100 * ih) ))
  fi
  ox=$(( ax * (W - dw) / 2 )) oy=$(( ay * (H - dh) / 2 ))
  if (( f >= 0 )); then
    (( dw <= W )) || ox=$(( (W - dw) / 2 ))
    if (( dh > H )); then
      oy=$(( H / 2 - f * dh / 100 ))
      (( oy <= 0 )) || oy=0
      (( oy >= H - dh )) || oy=$(( H - dh ))
    fi
  fi
  REPLY="$dw $dh $ox $oy"
}

__tt_bg_surface() {
  local -a pd=(${bgpad:-0 0 0 0 0})
  local -i gw=$(( pw * bgcw )) gh=$(( ph * bgch )) w h l t cap
  if (( ! bgrel )); then
    REPLY="0 0 $gw $gh"
    return 0
  fi
  w=$(( gw + pd[0] + pd[1] + bgcw / 2 )) h=$(( gh + pd[2] + pd[3] + bgch / 2 )) l=${pd[0]} t=${pd[2]}
  if (( pd[4] )); then
    l=$(( (w - gw) / 2 )) t=$(( (h - gh) / 2 )) cap=$(( (pd[0] + pd[1] + bgcw) / 2 ))
    (( pd[4] != 1 || t <= cap )) || t=$cap
  fi
  REPLY="$(( -l )) $(( -t )) $w $h"
}

__tt_bg_law() {
  local -i iw=$1 ih=$2 W=$3 H=$4 at=$6 dw dh
  case ${TTHEME_FITS[$TTHEME_ADAPTER]:-fit} in
    logo)
      if (( H < W )); then
        dh=$H dw=$(( iw * H / ih ))
      else
        dw=$W dh=$(( ih * W / iw ))
      fi
      REPLY="$dw $dh $(( (at - 1) % 3 * (W - dw) / 2 )) $(( (at - 1) / 3 * (H - dh) / 2 ))"
      ;;
    center) __tt_bg_frame "$iw" "$ih" "$W" "$H" 100 5 "$5" ;;
    *) __tt_bg_frame "$iw" "$ih" "$W" "$H" 100 "$at" "$5" ;;
  esac
}

__tt_bg_shape() {
  REPLY=${bgsize[$1]-}
  if __tt_within "$REPLY" 20 100; then
    { (( ${bgpos[$1]:-0} != 5 )) || __tt_bg_covers; } && ! __tt_bg_aligns && REPLY=window
  elif [[ $REPLY != fill ]]; then
    REPLY=window
  fi
}

__tt_bg_canvas() {
  local name=$1 shape img fit=contain
  local -i W=$2 H=$3
  local -a wh fr
  REPLY='' reply=()
  (( ! ${bgoff[$name]:-0} )) || return 1
  __tt_bg_shape "$name"
  shape=$REPLY
  case $shape in
    fill) img=${bgfill[$name]-} fit=cover ;;
    window)
      fit=cover
      if [[ "${bgsize[$name]-} ${bgpos[$name]-}" == "${bgshotkey[$name]-}" && -r ${bgshot[$name]-} ]]; then
        img=${bgshot[$name]}
      else
        img=${bgsrc[$name]-}
        __tt_bg_dim "$img" && (( W && H )) || return 1
        wh=(${bgdim[$img]})
        __tt_bg_frame "${wh[0]}" "${wh[1]}" "$W" "$H" "${bgsize[$name]}" "${bgpos[$name]}" contain "${bgfocus[$name]-}"
        reply=(cover "$W" "$H" $REPLY)
        REPLY=$img
        return 0
      fi
      ;;
    *) img=${bgsrc[$name]-} ;;
  esac
  __tt_bg_dim "$img" || return 1
  wh=(${bgdim[$img]})
  fr=("${wh[@]}" 0 0)
  if __tt_within "$shape" 20 99; then
    __tt_bg_frame "${wh[@]}" "${wh[@]}" "$shape" "${bgpos[$name]}" contain
    fr=($REPLY)
  fi
  reply=("$fit" "${wh[@]}" "${fr[@]}")
  REPLY=$img
}

__tt_bg_place() {
  local -i iw=$1 ih=$2 ox=$3 oy=$4 W=$5 H=$6 cw=$7 ch=$8 sx=$9 sy=${10} dw=${11} dh=${12} x0 x1 y0 y1 c0 c1 r0 r1 rows
  (( dw > 0 && dh > 0 )) || return 1
  x0=$(( sx > ox ? sx : ox )) y0=$(( sy > oy ? sy : oy ))
  if (( ${13:-0} )); then
    x1=$(( sx + dw < ox + W + cw ? sx + dw : ox + W + cw )) y1=$(( sy + dh < oy + H + ch ? sy + dh : oy + H + ch ))
    c0=$(( x0 >= 0 ? x0 / cw : -((cw - 1 - x0) / cw) )) r0=$(( y0 >= 0 ? y0 / ch : -((ch - 1 - y0) / ch) ))
    if (( sx + dw >= ox + W )); then
      c1=$(( x1 >= 0 ? (x1 + cw - 1) / cw : -(-x1 / cw) ))
    else
      c1=$(( x1 >= 0 ? x1 / cw : -((cw - 1 - x1) / cw) ))
    fi
    x1=$(( c1 * cw < sx + dw ? c1 * cw : sx + dw ))
  else
    x1=$(( sx + dw < W ? sx + dw : W )) y1=$(( sy + dh < H ? sy + dh : H ))
    c0=$(( (x0 + cw - 1) / cw )) c1=$(( x1 / cw )) r0=$(( (y0 + ch - 1) / ch )) r1=$(( y1 / ch ))
    x0=$(( c0 * cw )) x1=$(( c1 * cw )) y0=$(( r0 * ch )) y1=$(( r1 * ch )) rows=$(( r1 - r0 ))
  fi
  (( c1 > c0 && x1 > x0 && y1 > y0 )) || return 1
  REPLY="$c0 $r0 $(( c1 - c0 )) $(( rows )) $(( x0 - c0 * cw )) $(( y0 - r0 * ch )) $(( (x0 - sx) * iw / dw )) $(( (y0 - sy) * ih / dh )) $(( (x1 - x0) * iw / dw )) $(( (y1 - y0) * ih / dh ))"
}

__tt_bg_at() {
  if (( bgrel )); then
    printf '\e_Ga=p,i=%d,p=%d,P=999999,Q=999999,H=%d,V=%d,c=%d,r=%d%s,C=1,z=%d,q=2\e\\' "$1" "$1" "$3" "$4" "$5" "$6" "$7" "$2"
  else
    printf '\e[%d;%dH\e_Ga=p,i=%d,p=%d,c=%d,r=%d%s,C=1,z=%d,q=2\e\\' "$(( $4 + 1 ))" "$(( $3 + 1 ))" "$1" "$1" "$5" "$6" "$7" "$2"
  fi
}

__tt_bg_path() {
  local p=${1#\"}
  p=${p%\"}
  [[ $p != \~/* ]] || p=$HOME/${p#\~/}
  [[ -z $p || $p == /* ]] || p=$TTHEME_DATA/backgrounds/$p
  REPLY=$p
}

__tt_bg_unlisted() {
  local one
  for one in "${!bgcolors[@]}"; do [[ $one != "$1:"* ]] || unset 'bgcolors[$one]'; done
  for one in "${!bgedges[@]}"; do [[ $one != "$1:"* ]] || unset 'bgedges[$one]'; done
  for one in "${!bgcred[@]}"; do [[ $one != "$1:"* ]] || unset 'bgcred[$one]'; done
  for one in "${!bgpage[@]}"; do [[ $one != "$1:"* ]] || unset 'bgpage[$one]'; done
  for one in "${!bgprof[@]}"; do [[ $one != "$1:"* ]] || unset 'bgprof[$one]'; done
}

__tt_bg_load() {
  local name=$1 pal=${1%:*} key='' file dir=$TTHEME_DATA/backgrounds img='' fit=contain op=1 pos=center line stem='' size=100 one REPLY
  local -i at=5 pass
  local -a lines=() src pics=() pd
  [[ -z ${bgsrc[$name]+x} ]] || return 0
  [[ $name != *:* ]] || key=${name##*:}
  [[ $key != *[!A-Za-z0-9._-]* ]] || return 0
  __tt_bg_file "$pal"
  file=$REPLY
  bgfrom[$name]='' bgurl[$name]='' bgby[$name]='' bgtunef[$name]=$file.tune.conf bgofff[$name]=$file.off.conf bgimages[$name]=1
  if [[ -n $key ]]; then
    pd=(${bgpic[$pal:$key]-})
    lines=("# from ${pd[*]:4}" "background-image = ${pd[1]-}" 'background-image-fit = cover' 'background-image-position = top-right' "background-image-opacity = ${pd[2]-}" "config-file = ?${pd[0]-}.tune.conf" "config-file = ?${pd[0]-}.off.conf")
    [[ ${pd[3]-} == - ]] || lines+=("# by ${pd[3]-}")
    bgimages[$name]=${bgimages[$pal]:-1}
  elif [[ -r $dir/$file.conf ]]; then
    mapfile -t lines < "$dir/$file.conf"
    __tt_bg_unlisted "$pal"
  fi
  for line in "${lines[@]}"; do
    case $line in
      'config-file = ?'*.tune.conf) bgtunef[$name]=${line#config-file = \?} ;;
      'config-file = ?'*.off.conf) bgofff[$name]=${line#config-file = \?} ;;
      '# image '*/*[0-9])
        pd=(${line#\# image })
        [[ ${line##*/} == *[!0-9]* || ${pd[0]} == *[!A-Za-z0-9._-]* ]] || bgimages[$name]=${line##*/} bgact[$pal]=${pd[0]} ;;
      '# colors '*) pd=(${line#\# colors }); [[ -n $key ]] || bgcolors[$pal:${pd[0]-}]=${pd[1]-} ;;
      '# edge '*) pd=(${line#\# edge }); [[ -n $key ]] || bgedges[$pal:${pd[0]-}]="${pd[*]:1}" ;;
      '# credit '*) [[ -n $key ]] || { line=${line#\# credit }; bgcred[$pal:${line%% *}]=${line#* }; } ;;
      '# source '*) [[ -n $key ]] || { line=${line#\# source }; one=${line#* }; bgpage[$pal:${line%% *}]="${line##* } ${one% *}"; } ;;
      '# profile '*) [[ -n $key ]] || { line=${line#\# profile }; one=$pal:${line%% *}; bgprof[$one]=${bgprof[$one]-}${bgprof[$one]:+$'\n'}${line#* }; } ;;
      '# picture '*)
        pd=(${line#\# picture })
        [[ ${pd[0]-} != *[!A-Za-z0-9._-]* ]] || continue
        bgpic[$pal:${pd[0]-}]="${pd[*]:1}"
        pics+=("${pd[0]-}")
        ;;
    esac
  done
  [[ -n $key ]] || bgpics[$pal]="${pics[*]}"
  for pass in 1 2; do
    src=("${lines[@]}")
    if (( pass == 2 )); then
      src=()
      [[ ! -r $dir/${bgtunef[$name]} ]] || mapfile -t src < "$dir/${bgtunef[$name]}"
    fi
    for line in "${src[@]}"; do
      case $line in
        '# from '*)
          if (( pass == 1 )); then
            pd=(${line#\# from })
            bgfrom[$name]="${pd[*]:0:2}" bgurl[$name]=${pd[2]-}
          fi ;;
        '# by '*) (( pass != 1 )) || { line=${line#\# by }; bgby[$name]=${line//,/, }; } ;;
        'background-image = '* | 'background-image='*) img=${line#*=}; img=${img# } ;;
        'background-image-fit = '* | 'background-image-fit='*) fit=${line#*=}; fit=${fit# } ;;
        'background-image-opacity = '* | 'background-image-opacity='*) op=${line#*=}; op=${op# } ;;
        'background-image-position = '* | 'background-image-position='*) pos=${line#*=}; pos=${pos# } ;;
      esac
    done
    [[ $op =~ ^[0-9]+(\.[0-9]+)?$ ]] || op=1
    [[ $pos != center-center ]] || pos=center
    __tt_index "$pos" "${TTHEME_BG_POSITIONS[@]}"
    at=$REPLY
    (( at )) || at=5
    __tt_bg_path "$img"
    size=100 stem=''
    if [[ $REPLY =~ ^(.*)@fill-([0-9]+)\.png$ ]] && __tt_within "${BASH_REMATCH[2]}" 0 100; then
      stem=${REPLY%@fill-*} size=fill
    elif [[ $REPLY =~ ^(.*)@([0-9]+)-([^@]*)\.png$ ]] && { __tt_within "${BASH_REMATCH[2]}" 20 99 || { __tt_within "${BASH_REMATCH[2]}" 20 999 && [[ $REPLY == *-+([0-9])x+([0-9]).png ]]; }; }; then
      stem=${REPLY%@*} size=${REPLY##*@}
      size=${size%%-*}
    elif [[ $REPLY == *.png ]]; then
      stem=${REPLY%.png}
      [[ $fit != cover ]] || size=fill
    fi
    (( pass != 1 )) || bgdef[$name]="$size $at $op" bgbase[$name]=$REPLY
  done
  bgsize[$name]=$size bgpos[$name]=$at bgop[$name]=$op bgoff[$name]=0 bgshot[$name]='' bgshotkey[$name]='' bgfocus[$name]=50
  [[ ! -e $dir/${bgofff[$name]} ]] || bgoff[$name]=1
  bgload[$name]="$size $at $op ${bgoff[$name]}"
  [[ $size == fill || $REPLY != *@"$size"-*-+([0-9])x+([0-9]).png ]] || bgshot[$name]=$REPLY bgshotkey[$name]="$size $at"
  if [[ -n $stem ]]; then
    bgsrc[$name]=$stem.png bgfill[$name]=$stem.png
    for one in "$stem"@fill-+([0-9]).png; do
      line=${one##*@fill-}
      [[ -e $one ]] && __tt_within "${line%.png}" 0 100 || continue
      bgfill[$name]=$one bgfocus[$name]=${line%.png}
      break
    done
  else
    bgsrc[$name]=$REPLY bgfill[$name]=$REPLY
  fi
}

__tt_pv_bg_fresh() {
  [[ -n $pvjob ]] || return 0
  __tt_bg_load "$1"
  [[ -n ${bgsrc[$1]-} && ! -r ${bgsrc[$1]} ]] || return 0
  __tt_pv_bg_reset "${1%:*}"
  __tt_bg_load "${1%:*}"
  __tt_bg_load "$1"
}

__tt_bg_keyed() {
  REPLY=${1##*:}
  [[ $1 == *:* ]] || REPLY=${bgact[$1]-}
  REPLY=${1%:*}:$REPLY
}

__tt_bg_coloring() {
  __tt_bg_keyed "$1"
  REPLY=${bgcolors[$REPLY]:-tone}
}

__tt_bg_edge() {
  local -a row
  __tt_bg_keyed "$1"
  row=(${bgedges[$REPLY]-})
  REPLY=${row[0]-}
}

__tt_bg_edge_picked() {
  local REPLY
  local -a row
  __tt_bg_keyed "$1"
  row=(${bgedges[$REPLY]-})
  [[ ${row[1]-} == picked ]]
}

__tt_bg_edge_why() {
  local held
  local -a row
  __tt_bg_keyed "$1"
  row=(${bgedges[$REPLY]-})
  held=${row[2]-}
  REPLY=''
  for held in ${held//,/ }; do
    [[ $held != "$2:"* ]] || REPLY=${held#*:}
  done
  [[ -n $REPLY ]]
}

__tt_bg_image() {
  REPLY=${bgsrc[$1]-}
  [[ ${bgsize[$1]-} != fill ]] || REPLY=${bgfill[$1]-}
}

__tt_bg_label() {
  local size=${bgsize[$1]-}
  [[ $size == fill ]] || size+=%
  REPLY="$size  ${TTHEME_BG_POSITIONS[${bgpos[$1]} - 1]}  ${bgop[$1]-}"
}

__tt_bg_dim() {
  [[ ${LC_ALL-} == C ]] || { __tt_bytewise __tt_bg_dim "$@"; return $?; }
  local img=$1 c
  local -i n
  local -a d=()
  [[ -n $img && -r $img ]] || return 1
  if [[ -z ${bgdim[$img]-} ]]; then
    while (( ${#d[@]} < 24 )) && IFS= read -r -d '' -n 1 c; do
      n=0
      [[ -z $c ]] || printf -v n %d "'$c"
      d+=($(( n & 255 )))
    done 2> /dev/null < "$img"
    if (( ${#d[@]} == 24 && d[0] == 137 && d[1] == 80 && d[2] == 78 && d[3] == 71 )); then
      bgdim[$img]="$(( (d[16] << 24) | (d[17] << 16) | (d[18] << 8) | d[19] )) $(( (d[20] << 24) | (d[21] << 16) | (d[22] << 8) | d[23] ))"
    else
      bgdim[$img]=-
    fi
  fi
  [[ ${bgdim[$img]} != - ]]
}

__tt_bg_bake() {
  local place
  printf -v place '%dx%d%+d%+d' "$5" "$6" "$7" "$8"
  __tt_cli bake "$1" "$2" "${3}x$4" "$place" > /dev/null 2>&1
}

__tt_bg_include() {
  local file conf line REPLY
  local -a lines=() add=()
  __tt_bg_file "$1"
  file=$REPLY conf=$TTHEME_DATA/backgrounds/$REPLY.conf
  [[ ! -r $conf ]] || mapfile -t lines < "$conf"
  for line in "config-file = ?${bgtunef[$1]:-$file.tune.conf}" "config-file = ?${bgofff[$1]:-$file.off.conf}"; do
    __tt_in "$line" "${lines[@]}" || add+=("$line")
  done
  (( ${#add[@]} )) || return 0
  mkdir -p "${conf%/*}" && __tt_put "$conf" "${lines[@]}" "${add[@]}"
}

__tt_bg_write() {
  local name=$1 pal=${1%:*} dir=$TTHEME_DATA/backgrounds src=${bgsrc[$1]-} size=${bgsize[$1]-} shape img='' fit=contain f pos REPLY
  local -a wh fr sf
  local -i W H
  pos=${TTHEME_BG_POSITIONS[${bgpos[$1]:-5} - 1]}
  __tt_bg_surface
  sf=($REPLY) W=${sf[2]} H=${sf[3]}
  __tt_bg_file "$pal"
  [[ -r $dir/$REPLY.conf ]] || return 0
  [[ $name == *:* ]] || __tt_bg_include "$name" || return 1
  if [[ "$size ${bgpos[$1]} ${bgop[$1]}" == "${bgdef[$1]}" ]]; then
    rm -f -- "$dir/${bgtunef[$1]}"
  else
    __tt_bg_shape "$1"
    shape=$REPLY
    if [[ $shape == fill ]]; then
      img=${bgfill[$1]} fit=cover
    elif [[ $shape == 100 ]]; then
      img=$src
    elif __tt_within "$shape" 20 99; then
      __tt_bg_dim "$src" || return 1
      wh=(${bgdim[$src]})
      img=${src%.png}@$size-$pos.png
      __tt_bg_frame "${wh[@]}" "${wh[@]}" "$size" "${bgpos[$1]}" contain
      fr=($REPLY)
      [[ $img -nt $src ]] || __tt_bg_bake "$src" "$img" "${wh[@]}" "${fr[@]}" || return 1
    else
      fit=cover
      if [[ "$size ${bgpos[$1]}" == "${bgshotkey[$1]}" && -r ${bgshot[$1]} ]]; then
        img=${bgshot[$1]}
      else
        __tt_bg_dim "$src" && (( W && H )) || return 1
        wh=(${bgdim[$src]})
        img=${src%.png}@$size-$pos-${W}x$H.png
        __tt_bg_frame "${wh[@]}" "$W" "$H" "$size" "${bgpos[$1]}" contain "${bgfocus[$1]}"
        fr=($REPLY)
        [[ $img -nt $src ]] || __tt_bg_bake "$src" "$img" "$W" "$H" "${fr[@]}" || return 1
      fi
    fi
    __tt_tilde "$img"
    __tt_put "$dir/${bgtunef[$1]}" "background-image = $REPLY" "background-image-fit = $fit" "background-image-position = $pos" "background-image-opacity = ${bgop[$1]}" || return 1
  fi
  if (( ${bgoff[$1]:-0} )); then
    __tt_put "$dir/${bgofff[$1]}" 'background-image =' || return 1
  else
    rm -f -- "$dir/${bgofff[$1]}"
  fi
  if [[ $src == /*.png ]]; then
    for f in "${src%.png}"@+([0-9])-*.png; do
      size=${f#"${src%.png}@"}
      [[ -e $f ]] && __tt_within "${size%%-*}" 20 999 || continue
      [[ $f == "$img" || $f == "${bgbase[$1]-}" ]] || rm -f -- "$f"
    done
  fi
  return 0
}

__tt_pv_bg_inc() {
  local REPLY
  bginc=''
  [[ $TTHEME_BG == off ]] || ! __tt_bg_shown || bginc=$REPLY
  return 0
}

__tt_pv_bg_open() {
  bgcw=0 bgch=0 bgrel=0 bgmx=0 bgmy=0 bgpad='' bganchor=0 TTHEME_BG_FAILED=()
  __tt_pv_bg_inc
  (( TTHEME_TMUX )) || { __tt_bg_cells; TTHEME_TYPED=''; }
}

__tt_pv_bg_show() {
  (( bgcw )) || return 0
  local name=$1 img='' op bg id='' keys REPLY
  local -a p=(${TTHEME_PALETTE[${1%:*}]-}) wh at px sf cv=() lw reply
  local -i cols=$(( pw + 2 * bgmx )) rows=$(( ph + 2 * bgmy )) r g b a
  (( ${#p[@]} >= 20 )) || return 0
  bgname=$name
  __tt_pv_bg_fresh "$name"
  __tt_bg_load "$name"
  if [[ $name == "$bginc" && "${bgsize[$name]-} ${bgpos[$name]-} ${bgop[$name]-} ${bgoff[$name]-}" == "${bgload[$name]-}" ]]; then
    printf '\e_Ga=d,d=i,i=1,q=2\e\\\e_Ga=d,d=i,i=2,q=2\e\\'
    [[ -z $bgshown ]] || printf '\e_Ga=d,d=i,i=%d,p=%d,q=2\e\\' "$bgshown" "$bgshown"
    bgshown=''
    return 0
  fi
  op=${bgop[$name]:-1}
  __tt_bg_surface
  sf=($REPLY)
  ! __tt_bg_canvas "$name" "${sf[2]}" "${sf[3]}" || img=$REPLY cv=("${reply[@]}")
  bg=${p[0]#\#}
  __tt_milli "$op"
  r=$((16#${bg:0:2})) g=$((16#${bg:2:2})) b=$((16#${bg:4:2})) a=$(( ((1000 - REPLY) * 255 + 500) / 1000 ))
  (( a >= 0 )) || a=0
  if (( bgrel && ! bganchor )); then
    printf '\e_Ga=t,f=32,s=1,v=1,i=999999,q=2;AAAAAA==\e\\\e[H\e_Ga=p,i=999999,p=999999,c=1,r=1,C=1,z=-1073741828,q=2\e\\'
    bganchor=1
  fi
  px=("$r" "$g" "$b")
  __tt_b64 "${px[@]}" "${px[@]}" "${px[@]}" "${px[@]}" "${px[@]}" "${px[@]}" "${px[@]}" "${px[@]}" "${px[@]}"
  printf '\e_Ga=t,f=24,s=3,v=3,i=1,q=2;%s\e\\' "$REPLY"
  __tt_bg_at 1 -1073741827 "$(( -bgmx ))" "$(( -bgmy ))" "$cols" "$rows" ,x=1,y=1,w=1,h=1
  px+=("$a")
  __tt_b64 "${px[@]}" "${px[@]}" "${px[@]}" "${px[@]}" "${px[@]}" "${px[@]}" "${px[@]}" "${px[@]}" "${px[@]}"
  printf '\e_Ga=t,f=32,s=3,v=3,i=2,q=2;%s\e\\' "$REPLY"
  __tt_bg_at 2 -1073741825 "$(( -bgmx ))" "$(( -bgmy ))" "$cols" "$rows" ,x=1,y=1,w=1,h=1
  if [[ -n $img ]] && __tt_bg_dim "$img"; then
    wh=(${bgdim[$img]})
    __tt_bg_law "${cv[1]}" "${cv[2]}" "${sf[2]}" "${sf[3]}" "${cv[0]}" "${bgpos[$name]}"
    lw=($REPLY)
    if __tt_bg_place "${wh[@]}" "${sf[@]}" "$bgcw" "$bgch" \
      "$(( sf[0] + lw[2] + cv[5] * lw[0] / cv[1] ))" "$(( sf[1] + lw[3] + cv[6] * lw[1] / cv[2] ))" \
      "$(( cv[3] * lw[0] / cv[1] ))" "$(( cv[4] * lw[1] / cv[2] ))" "$bgrel"; then
      at=($REPLY)
      __tt_bg_crop "$img" "${wh[@]}" "${at[7]}" "${at[9]}"
      case $? in
        0) id=${REPLY% *} at[7]=${REPLY##* } ;;
        2) bgname=''; return 0 ;;
      esac
    fi
  fi
  [[ -z $bgshown || $bgshown == "$id" ]] || printf '\e_Ga=d,d=i,i=%d,p=%d,q=2\e\\' "$bgshown" "$bgshown"
  bgshown=$id
  [[ -n $id ]] || return 0
  keys=",x=${at[6]},y=${at[7]},w=${at[8]},h=${at[9]}"
  (( ! bgrel )) || keys=",X=${at[4]},Y=${at[5]}$keys"
  __tt_bg_at "$id" -1073741826 "${at[@]:0:4}" "$keys"
}

__tt_bg_transmit() {
  local REPLY
  __tt_b64s "$2"
  printf '\e_Ga=t,t=f,f=100,i=%d,q=2;%s\e\\' "$1" "$REPLY"
}

__tt_bg_send() {
  local one first
  local -i cost=0
  local -a order=()
  if [[ -n ${bgsent[$1]-} ]]; then
    for one in "${bgorder[@]}"; do [[ $one == "$1" ]] || order+=("$one"); done
    bgorder=("${order[@]}" "$1")
  else
    ! __tt_bg_dim "$1" || cost=$(( ${bgdim[$1]% *} * ${bgdim[$1]#* } * 4 ))
    bgsent[$1]=$(( ++bgnext + 2 )) bgcost[$1]=$cost
    (( bgbytes += cost ))
    bgorder+=("$1")
    __tt_bg_transmit "${bgsent[$1]}" "$1"
    while (( ${#bgorder[@]} > 1 && bgbytes > 134217728 )); do
      first=${bgorder[0]}
      printf '\e_Ga=d,d=I,i=%d,q=2\e\\' "${bgsent[$first]}"
      cost=${bgcost[$first]:-0}
      (( bgbytes -= cost ))
      unset 'bgsent[$first]' 'bgcost[$first]'
      bgorder=("${bgorder[@]:1}")
    done
  fi
  REPLY=${bgsent[$1]}
}

__tt_bg_forget() {
  local id
  for id in "${bgsent[@]}"; do
    printf '\e_Ga=d,d=I,i=%d,q=2\e\\' "$id"
  done
  bgsent=() bgcost=() bgorder=() bgbytes=0 bgthumb=()
}

__tt_pv_bg_lost() {
  __tt_bg_forget
  bgname='' bgshown='' bganchor=0
}

__tt_pv_bg_fs() {
  local name=$1 src=${bgsrc[$1]-} fill=${bgfill[$1]-}
  local -a wh fwh sf
  local -i W H kw kh
  __tt_bg_surface
  sf=($REPLY) W=${sf[2]} H=${sf[3]}
  REPLY=0
  (( W && H )) || return 1
  __tt_bg_dim "$src" && __tt_bg_dim "$fill" || return 1
  wh=(${bgdim[$src]}) fwh=(${bgdim[$fill]})
  kw=$(( wh[0] < wh[1] * fwh[0] / fwh[1] ? wh[0] : wh[1] * fwh[0] / fwh[1] ))
  kh=$(( kw * fwh[1] / fwh[0] ))
  REPLY=$(( 100 * (W * kh > H * kw ? W * kh : H * kw) * wh[0] * wh[1] / (kw * kh * (W * wh[1] < H * wh[0] ? W * wh[1] : H * wh[0])) ))
}

__tt_bg_resized() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local size=$1
  local -i n=$2 fs=$3 low=${TTHEME_PANEL[low]} whole=${TTHEME_PANEL[whole]}
  if (( n < 0 )); then
    if [[ $size == fill ]]; then
      (( fs )) || return 1
      size=$(( fs > whole ? fs : whole ))
      n=$(( n + 1 ))
    fi
    if (( n )); then
      size=$(( size + n ))
      (( size >= low )) || size=$low
    fi
  elif [[ $size != fill ]]; then
    if (( size + n > fs )); then
      size=fill
    else
      size=$(( size + n ))
    fi
  fi
  REPLY=$size
}

__tt_pv_bg_adjust() {
  ! __tt_pv_held || return 0
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  (( bgcw )) && [[ -n $tpick ]] || return 0
  local name=$tpick size op REPLY
  local -i n=${2:-0} at off o m fs=0 lo hi
  local -a def
  __tt_bg_load "$name"
  __tt_bg_image "$name"
  __tt_bg_dim "$REPLY" || return 0
  size=${bgsize[$name]} op=${bgop[$name]} at=${bgpos[$name]} off=${bgoff[$name]} def=(${bgdef[$name]})
  __tt_milli "$op"
  o=$(( (REPLY + 5) / 10 ))
  ! __tt_pv_bg_fs "$name" || fs=$REPLY
  case $1 in
    on) off=$(( ! off )) ;;
    def)
      case $n in
        1) size=${def[0]} ;;
        2) at=${def[1]} ;;
        3) op=${def[2]} ;;
        *) size=${def[0]} at=${def[1]} op=${def[2]} off=0 ;;
      esac
      ;;
    *)
      (( ! off )) || return 0
      case $1 in
        size)
          __tt_bg_resized "$size" "$n" "$fs" || return 0
          size=$REPLY
          ;;
        pos) at=$(( ((at - 1 + n) % 9 + 9) % 9 + 1 )) ;;
        at) at=$n ;;
        sizeat)
          lo=${TTHEME_PANEL[low]} hi=$(( fs > TTHEME_PANEL[whole] ? fs : TTHEME_PANEL[whole] ))
          m=$(( lo + n * (hi - lo + 1) / 1000 ))
          if (( n >= 1000 || (fs && m > fs) )); then
            size=fill
          else
            size=$m
          fi
          ;;
        opto | op)
          m=$n
          [[ $1 == opto ]] || m=$(( o + n ))
          (( m >= 0 )) || m=0
          (( m <= 100 )) || m=100
          (( m == o )) || printf -v op '%d.%02d' "$(( m / 100 ))" "$(( m % 100 ))"
          ;;
      esac
      ;;
  esac
  [[ $size != "${bgsize[$name]}" || $at != "${bgpos[$name]}" || $op != "${bgop[$name]}" || $off != "${bgoff[$name]}" ]] || return 0
  if [[ $size != "${bgsize[$name]}" ]]; then
    osd=$size osdt=100
    [[ $size == fill ]] || osd+=%
  fi
  bgsize[$name]=$size bgpos[$name]=$at bgop[$name]=$op bgoff[$name]=$off bgname=''
}

__tt_pv_bg_state() {
  REPLY=''
  (( bgcw )) || return 1
  __tt_bg_load "$1"
  __tt_bg_image "$1"
  __tt_bg_dim "$REPLY" || { REPLY=''; return 1; }
  if (( ${bgoff[$1]:-0} )); then
    REPLY=off
  else
    __tt_bg_label "$1"
  fi
}

__tt_pv_bg_findable() {
  (( bgcw ))
}

__tt_pv_bg_find() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local name=$1 err lab REPLY
  local -a reply=()
  local -i rc n=${#TTHEME_SCENES[@]}
  local -x TTHEME_SCENE='' TTHEME_HANDOVER=1
  (( ! n )) || { REPLY=${TTHEME_SCENES[(scene % n + n) % n]}; TTHEME_SCENE=${REPLY,,}; }
  [[ $applied == "$painted" ]] || { __tt_apply "$applied" && painted=$applied; }
  __tt_pv_bg_commit "$name"
  __tt_pv_bg_close
  __tt_bg_hide "$name"
  err=$(__tt_cli find "$name" 2>&1 > /dev/tty)
  rc=$?
  __tt_pv_back
  ! __tt_reconfig || __tt_pv_reconfigured "${reply[@]}"
  err=${err//$'\n'/ }
  err=${err##+( )}
  __tt_label "$name"
  lab=$REPLY
  (( rc != 1 )) || msg=${err:-"Find failed for $lab"} msgt=300
  (( rc == 0 )) || return 1
  __tt_pv_bg_reset "$name"
  __tt_bg_load "$name"
  bgload[$name]='' bgedit[$name]=1
  msg=${err:-"Background  $lab"} msgt=200
  return 0
}

__tt_pv_bg_commit() {
  local img
  for img in "${!bgedit[@]}"; do
    [[ $img == "$1" || $img == "$1:"* ]] || continue
    __tt_bg_write "$img"
    unset 'bgedit[$img]'
  done
  img=$1
  unset 'bgview[$img]' 'bgswap[$img]'
}

__tt_pv_bg_reset() {
  local img
  for img in "${!bgsrc[@]}"; do
    [[ $img != "$1" && $img != "$1:"* ]] || unset 'bgsrc[$img]'
  done
  __tt_bg_unlisted "$1"
  img=$1
  unset 'bgview[$img]' 'bgswap[$img]'
}

__tt_pv_bg_images() {
  __tt_bg_load "$1"
  REPLY=${bgimages[$1]:-1}
}

__tt_pv_img() {
  REPLY=$1
  [[ -z ${2-} || $2 == "${bgact[$1]-}" ]] || REPLY=$1:$2
}

__tt_pv_tsnap() { tsnaps[$1]="${bgsize[$1]-} ${bgpos[$1]-} ${bgop[$1]-} ${bgoff[$1]-}"; }

__tt_pv_tune_open() {
  local REPLY
  __tt_bg_load "$1"
  __tt_pv_shows "$1"
  tpick=$REPLY tune=$1 tf=1 tsnaps=()
  __tt_bg_load "$tpick"
  __tt_pv_tsnap "$tpick"
}

__tt_pv_bg_pick() {
  local -a keys=(${bgpics[$tune]-})
  local cur=${tpick##*:} REPLY
  local -i n=${#keys[@]} at
  if (( n < 2 )); then
    __tt_label "$tune"
    msg="$REPLY has one picture" msgt=200
    return 0
  fi
  [[ $tpick == *:* ]] || cur=${bgact[$tune]-}
  __tt_index "$cur" "${keys[@]}"
  at=$REPLY
  (( at )) || at=1
  __tt_pv_bg_take "${keys[(at - 1 + $1 + n) % n]}"
}

__tt_pv_bg_take() {
  local REPLY
  __tt_in "$1" ${bgpics[$tune]-} || return 0
  __tt_pv_img "$tune" "$1"
  tpick=$REPLY
  __tt_bg_load "$tpick"
  [[ -n ${tsnaps[$tpick]+x} ]] || __tt_pv_tsnap "$tpick"
  bgname=''
}

__tt_pv_bg_unlist() {
  local one
  local -a keys=(${bgpics[$1]-}) left=()
  local -i at
  __tt_index "$2" "${keys[@]}"
  at=$REPLY
  REPLY=''
  (( at )) || return 0
  for one in "${keys[@]}"; do [[ $one == "$2" ]] || left+=("$one"); done
  bgpics[$1]="${left[*]}"
  (( ${#left[@]} )) || return 0
  (( at <= ${#left[@]} )) || at=${#left[@]}
  __tt_pv_img "$1" "${left[at - 1]}"
}

__tt_pv_bg_drop() {
  ! __tt_pv_held || return 0
  __tt_pv_behind_wait
  local name=$tune key=${tpick##*:} next REPLY
  local -i row=$tf
  [[ $tpick == *:* ]] || key=${bgact[$name]-}
  __tt_pv_bg_unlist "$name" "$key"
  next=$REPLY
  __tt_pv_untune
  __tt_pv_bg_commit "$name"
  [[ -z $next ]] || __tt_pv_bg_reopen "$name" "$next" "$row"
  __tt_pv_behind "$name" '' __tt_pv_bg_redone 'Removing the picture' __tt_cli image "$name" drop ${key:+"$key"}
}

__tt_pv_bg_reopen() {
  local pick=$2 REPLY
  __tt_pv_tune_open "$1"
  if [[ $pick == *:* ]]; then
    __tt_pv_img "$1" "${pick##*:}"
    pick=$REPLY
  fi
  if [[ -n $pick && $pick != "$tpick" ]]; then
    tpick=$pick
    __tt_bg_load "$tpick"
    __tt_pv_tsnap "$tpick"
  fi
  tf=$3
}

__tt_pv_bg_recolor() {
  ! __tt_pv_held || return 0
  __tt_pv_behind_wait
  local name=$tune was=$tpick key=${tpick##*:} want=original note='Drawing in its own colors' REPLY
  local -i row=$tf
  [[ $tpick == *:* ]] || key=${bgact[$name]-}
  __tt_bg_coloring "$tpick"
  [[ $REPLY != original ]] || want=tone note="Tinting it in the palette's color"
  __tt_pv_tune_stage
  __tt_pv_bg_commit "$name"
  __tt_pv_bg_reopen "$name" "$was" "$row"
  __tt_pv_behind "$name" "$was" __tt_pv_bg_restyled "$note" __tt_cli image "$name" "$want" "$key"
  pvjobwant=$want
}

__tt_pv_bg_reedge() {
  ! __tt_pv_held || return 0
  __tt_pv_behind_wait
  local name=$tune was=$tpick key=${tpick##*:} want=$1 note='Cutting it out with a white edge' REPLY
  local -i row=$tf
  [[ $tpick == *:* ]] || key=${bgact[$name]-}
  if [[ $want == follow ]]; then
    __tt_bg_edge_picked "$tpick" || return 0
    note='Following the Sticker setting again'
  else
    if __tt_bg_edge_why "$tpick" "$want"; then
      msg=${TTHEME_EDGE_WHY[$REPLY]-} msgt=200
      return 0
    fi
    __tt_bg_edge "$tpick"
    if [[ $want == "$REPLY" ]]; then
      ! __tt_bg_edge_picked "$tpick" || return 0
      note='Keeping this edge when the Sticker setting changes'
    else
      case $want in
        whole) note='Drawing it whole, with its own background' ;;
        cut) note='Cutting it out' ;;
      esac
    fi
  fi
  __tt_pv_tune_stage
  __tt_pv_bg_commit "$name"
  __tt_pv_bg_reopen "$name" "$was" "$row"
  __tt_pv_behind "$name" "$was" __tt_pv_bg_restyled "$note" __tt_cli image "$name" "$want" "$key"
  [[ $want == follow ]] || pvjobwant=edge:$want
}

__tt_pv_bg_edge_step() {
  local REPLY
  local -a edges=()
  local -i at i
  for (( i = 0; i < ${#TTHEME_PANEL_EDGES[@]}; i += 2 )); do edges+=("${TTHEME_PANEL_EDGES[i]}"); done
  __tt_bg_edge "$tpick"
  __tt_index "$REPLY" "${edges[@]}"
  at=$(( REPLY + $1 ))
  (( at >= 1 && at <= ${#edges[@]} )) || return 0
  __tt_pv_bg_reedge "${edges[at - 1]}"
}

__tt_pv_bg_redone() {
  local name=$1 err=$2 REPLY
  local -i rc=$3
  resized=1 bgdim=()
  __tt_pv_bg_reset "$name"
  __tt_bg_load "$name"
  bgload[$name]='' bgedit[$name]=1
  __tt_label "$name"
  msg=${err:-"Background  $REPLY"} msgt=$(( rc ? 300 : 200 ))
  [[ $tename == "$name" ]] || return 0
  __tt_bg_file "$name"
  if [[ -r $TTHEME_DATA/backgrounds/$REPLY.conf ]]; then
    __tt_pv_bg_reopen "$name" "$tpick" "$tf"
  else
    tune='' tpick='' tsnaps=() bgname=''
  fi
  return 0
}

__tt_pv_bg_restyled() {
  __tt_pv_bg_redone "$@"
  (( $3 )) || msg='' msgt=0
  return 0
}

__tt_pv_bg_tuned() {
  [[ -n ${bgdef[$1]-} ]] || return 1
  local REPLY
  local -i was
  local -a def=(${bgdef[$1]})
  case ${2-} in
    1) [[ ${bgsize[$1]} != "${def[0]}" ]] ;;
    2) (( ${bgpos[$1]} != def[1] )) ;;
    3)
      __tt_milli "${bgop[$1]}"
      was=$REPLY
      __tt_milli "${def[2]:-1}"
      (( was != REPLY )) ;;
    *) (( ${bgoff[$1]:-0} )) || __tt_pv_bg_tuned "$1" 1 || __tt_pv_bg_tuned "$1" 2 || __tt_pv_bg_tuned "$1" 3 ;;
  esac
}

__tt_pv_bg_panel() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local name=$1 z=${TTHEME_SGR[reset]} b=${TTHEME_SGR[bold]} d=${TTHEME_SGR[dim]} c=$ac val sty mark choice shown zone trackoff REPLY
  local -a chips words reply
  local -i held trackhov trackpress trackquiet
  local -i r0=$2 col=$3 end=$4 off=${bgoff[$1]:-0} T lo=${TTHEME_PANEL[low]} hi=${TTHEME_PANEL[whole]} v k i r y knob pos=${bgpos[$1]:-5} o tuned over x
  T=$(( end - col - TTHEME_PANEL[spare] )) v=$(( col + TTHEME_PANEL[value] ))
  (( color )) || z='' b='' d='' c=''
  (( T >= TTHEME_PANEL[least] )) || T=${TTHEME_PANEL[least]}
  __tt_pv_bg_fs "$name" && (( REPLY > hi )) && hi=$REPLY
  for k in 1 2 3 4 5; do
    r=$(( r0 + TTHEME_PANEL_ROWS[k - 1] ))
    pvz+=("$r $col $(( v - 1 )) tefield $k")
    sty=$d over=0
    case $mhov in
      "tefield $k" | "track $k") over=1 ;;
      place\ *) (( k != 2 )) || over=1 ;;
      colors\ *) (( k != 4 )) || over=1 ;;
      edge\ *) (( k != 5 )) || over=1 ;;
    esac
    (( color )) || over=0
    (( ! over )) || sty=''
    (( tf != k || off )) || sty=$b
    out+=$'\e['$r';'$col'H'
    if (( tf == k && ! off )); then
      out+=$c${TTHEME_MARKS[focus]}$z' '
    elif (( over )); then
      out+=$d${TTHEME_MARKS[focus]}$z' '
    else
      out+='  '
    fi
    out+=$sty${TTHEME_PANEL_LABELS[k - 1]}$z
    if (( k >= 4 )); then
      if (( k == 4 )); then
        __tt_bg_coloring "$name"
        val=$REPLY chips=("${TTHEME_PANEL_COLORINGS[@]}") zone=colors
        [[ -z $pvjobwant || $pvjobwant == edge:* || $name != "$pvjobpick" ]] || val=$pvjobwant
      else
        __tt_bg_edge "$name"
        val=$REPLY chips=("${TTHEME_PANEL_EDGES[@]}") zone=edge
        [[ $pvjobwant != edge:* || $name != "$pvjobpick" ]] || val=${pvjobwant#edge:}
      fi
      out+=$'\e['$r';'$v'H'
      x=$v words=() held=1 trackhov=0 trackpress=$mhp trackquiet=$(( tf != k || off )) trackoff=''
      for (( i = 0; i < ${#chips[@]}; i += 2 )); do
        choice=${chips[i]} shown=${chips[i + 1]}
        words+=("$shown")
        pvz+=("$r $x $(( x + ${#shown} + 1 )) $zone $choice")
        (( x += ${#shown} + 2 + ! color ))
        [[ $choice != "$val" ]] || held=${#words[@]}
        [[ $mhov != "$zone $choice" || $choice == "$val" ]] || trackhov=${#words[@]}
        [[ $zone == edge && $choice != "$val" ]] && __tt_bg_edge_why "$name" "$choice" && trackoff+=" ${#words[@]}"
      done
      __tt_pv_span_of "$held" "${words[@]}"
      __tt_pv_thumb "$zone" "${reply[@]}"
      __tt_track "$held" "${reply[@]}" "${words[@]}"
      out+=$REPLY
      if (( k == 5 )) && __tt_bg_edge_picked "$name"; then
        mark=$d
        (( tf != k )) || mark=$b$c
        out+=$'\e['$r';'$end'H'$mark'↺'$z
      fi
      continue
    fi
    if (( k == 2 )); then
      for (( i = 1; i <= 9; i++ )); do
        y=$(( r - 1 + (i - 1) / 3 )) x=$(( v + (i - 1) % 3 * 3 ))
        pvz+=("$y $(( x - 1 )) $(( x + 1 )) place $i")
        out+=$'\e['$y';'$x'H'
        if (( ! color )); then
          if (( i == pos )); then out+='#'; else out+=.; fi
        elif (( i == pos && ! off )); then
          out+=$b$c■$z
        elif (( i == pos )); then
          out+=$d■$z
        elif [[ $mhov == "place $i" ]]; then
          out+=$c${TTHEME_MARKS[spot]}$z
        else
          out+=$d${TTHEME_MARKS[spot]}$z
        fi
      done
      val=${TTHEME_BG_POSITIONS[pos - 1]}
      if __tt_pv_bg_tuned "$name" 2; then tuned=1; else tuned=0; fi
    else
      if (( k == 1 )); then
        if [[ ${bgsize[$name]-} == fill ]]; then
          knob=$(( T - 1 )) val=fill
        else
          knob=$(( (${bgsize[$name]:-100} - lo) * (T - 1) / (hi - lo + 1) )) val=${bgsize[$name]-}%
        fi
        if __tt_pv_bg_tuned "$name" 1; then tuned=1; else tuned=0; fi
      else
        if __tt_pv_bg_tuned "$name" 3; then tuned=1; else tuned=0; fi
        val=${bgop[$name]-}
        __tt_milli "${val:-1}"
        o=$(( (REPLY + 5) / 10 ))
        knob=$(( o * (T - 1) / 100 ))
      fi
      (( knob >= 0 )) || knob=0
      (( knob <= T - 1 )) || knob=$(( T - 1 ))
      __tt_pv_thumb "knob$k" "$knob" 1
      knob=${reply[0]}
      pvz+=("$r $v $(( v - 1 + T )) track $k")
      out+=$'\e['$r';'$v'H'
      if (( ! color )); then
        __tt_fill "$knob" =
        out+=${REPLY}O
        __tt_fill "$(( T - 1 - knob ))" -
        out+=$REPLY
      elif (( off )); then
        __tt_fill "$knob" ━
        out+=$d$REPLY${TTHEME_MARKS[on]}
        __tt_fill "$(( T - 1 - knob ))" ─
        out+=$REPLY$z
      else
        __tt_fill "$knob" ━
        out+=$c$REPLY$b${TTHEME_MARKS[on]}$z
        [[ $mhov == "track $k" ]] || out+=$d
        __tt_fill "$(( T - 1 - knob ))" ─
        out+=$REPLY$z
      fi
    fi
    out+=$'\e['$r';'$(( end - ${#val} - 1 ))'H'$sty$val$z
    if (( tuned )); then
      mark=$d
      (( tf != k )) || mark=$b$c
      out+=$'\e['$r';'$end'H'$mark'↺'$z
    fi
  done
}

__tt_pv_bg_fit() {
  local -i tr=$1 tc show
  tc=$(( (2 * tr * bgch * $2 + $3 * bgcw) / (2 * $3 * bgcw) ))
  (( tc >= TTHEME_PANEL[narrowest] )) || tc=${TTHEME_PANEL[narrowest]}
  (( tc <= TTHEME_PANEL[widest] )) || tc=${TTHEME_PANEL[widest]}
  show=$(( $5 < TTHEME_PANEL[most] ? $5 : TTHEME_PANEL[most] ))
  while (( show > 1 && show * (tc + TTHEME_PANEL[gap]) - 1 > $4 )); do
    (( show-- ))
  done
  reply=("$tc" "$show")
}

__tt_pv_bg_strip() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  __tt_pv_bg_fresh "$5"
  local pal=$4 pick=$5 dir=$TTHEME_DATA/backgrounds cur thumb want sty bar top side bot cmd buf='' z=${TTHEME_SGR[reset]} d=${TTHEME_SGR[dim]} REPLY
  local -a keys=(${bgpics[$4]-}) wh pd reply
  local -i r0=$1 col=$2 end=$3 n=${#keys[@]} at show tc tr=${TTHEME_PANEL[strip]} gap=${TTHEME_PANEL[gap]} i k x r id slot first
  bgframe=''
  if (( n < 1 )); then
    __tt_pv_bg_strip_off
    return 0
  fi
  cur=${pick##*:}
  [[ $pick == *:* ]] || cur=${bgact[$pal]-}
  __tt_index "$cur" "${keys[@]}"
  at=$REPLY
  (( at )) || at=1
  pd=(${bgpic[$pal:${keys[at - 1]}]-})
  if (( r0 + tr + 3 >= ph )) || ! __tt_bg_dim "$dir/${pd[1]-}"; then
    __tt_pv_bg_strip_off
    return 0
  fi
  wh=(${bgdim[$dir/${pd[1]}]})
  __tt_pv_bg_fit "$tr" "${wh[@]}" "$(( end - col ))" "$n"
  tc=${reply[0]} show=${reply[1]}
  __tt_pv_bg_fit "${TTHEME_PANEL[short]}" "${wh[@]}" "$(( end - col ))" "$n"
  (( reply[1] <= show )) || tr=${TTHEME_PANEL[short]} tc=${reply[0]} show=${reply[1]}
  first=1
  (( n <= show )) || first=$(( ((at - 1 - show / 2) % n + n) % n + 1 ))
  for (( i = 0; i < show; i++ )); do
    k=$(( (first - 1 + i) % n + 1 ))
    x=$(( col + i * (tc + gap) ))
    slot=$(( i + 1 )) cur=${keys[k - 1]}
    if (( k == at )); then
      __tt_fill "$tc" ━
      sty=$d top="┏$REPLY┓" side=┃ bot="┗$REPLY┛"
      (( tfocus != 1 || tf != 6 )) || sty=${TTHEME_SGR[bold]}$ac
      bgframe="$(( r0 + 1 )) $x $tc $tr $pick"
    else
      __tt_fill "$tc" ─
      sty=$d top="╭$REPLY╮" side=│ bot="╰$REPLY╯"
      [[ $mhov != "tepic $cur" ]] || sty=$ac
    fi
    buf+=$'\e['$(( r0 + 1 ))';'$x'H'$sty$top$z$'\e['$(( r0 + tr + 2 ))';'$x'H'$sty$bot$z
    for (( r = 1; r <= tr + 2; r++ )); do
      pvz+=("$(( r0 + r )) $x $(( x + tc + 1 )) tepic $cur")
    done
    for (( r = 0; r < tr; r++ )); do
      buf+=$'\e['$(( r0 + 2 + r ))';'$x'H'$sty$side$z$'\e['$(( r0 + 2 + r ))';'$(( x + tc + 1 ))'H'$sty$side$z
    done
    pd=(${bgpic[$pal:$cur]-})
    thumb=$dir/${pd[0]-}@thumb.png
    [[ -r $thumb ]] || continue
    __tt_bg_send "$thumb" || continue
    id=$REPLY
    want="$id $(( r0 + 2 )) $(( x + 1 )) $tc $tr"
    __tt_bg_lasting && [[ ${bgthumb[$slot]-} == "$want" ]] && continue
    if [[ -n ${bgthumb[$slot]-} ]]; then
      printf -v cmd '\e_Ga=d,d=i,i=%d,p=%d,q=2\e\\' "${bgthumb[$slot]%% *}" "$(( 700000 + slot ))"
      buf+=$cmd
    fi
    printf -v cmd '\e[%d;%dH\e_Ga=p,i=%d,p=%d,c=%d,r=%d,C=1,z=-1,q=2\e\\' "$(( r0 + 2 ))" "$(( x + 1 ))" "$id" "$(( 700000 + slot ))" "$tc" "$tr"
    buf+=$cmd
    bgthumb[$slot]=$want
  done
  for cur in "${!bgthumb[@]}"; do
    (( cur > show )) || continue
    printf -v cmd '\e_Ga=d,d=i,i=%d,p=%d,q=2\e\\' "${bgthumb[$cur]%% *}" "$(( 700000 + cur ))"
    buf+=$cmd
    unset 'bgthumb[$cur]'
  done
  printf '%s' "$buf"
}

__tt_pv_bg_strip_off() {
  local slot
  for slot in "${!bgthumb[@]}"; do
    printf '\e_Ga=d,d=i,i=%d,p=%d,q=2\e\\' "${bgthumb[$slot]%% *}" "$(( 700000 + slot ))"
  done
  bgthumb=() bgframe=''
}

__tt_pv_bg_orbit() {
  [[ -n $bgframe ]] || return 0
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local -a at=($bgframe)
  local -i r=${at[0]} c=${at[1]} w=$(( at[2] + 2 )) h=$(( at[3] + 2 )) n tip i y x
  local buf='' z=${TTHEME_SGR[reset]} on=${TTHEME_SGR[bold]}${TTHEME_SGR[accent]} off=${TTHEME_SGR[dim]}${TTHEME_SGR[accent]} sty g
  n=$(( 2 * w + 2 * h - 4 ))
  tip=$(( $1 * TTHEME_PANEL[step] % n ))
  for (( i = 0; i < n; i++ )); do
    if (( i < w )); then
      y=0 x=$i
    elif (( i < w + h - 2 )); then
      y=$(( i - w + 1 )) x=$(( w - 1 ))
    elif (( i < 2 * w + h - 2 )); then
      y=$(( h - 1 )) x=$(( 2 * w + h - 3 - i ))
    else
      y=$(( n - i )) x=0
    fi
    if (( y > 0 && y < h - 1 )); then
      g=┃
    elif (( x > 0 && x < w - 1 )); then
      g=━
    elif (( y == 0 )); then
      g=┏
      (( ! x )) || g=┓
    else
      g=┗
      (( ! x )) || g=┛
    fi
    sty=$off
    (( (tip - i + n) % n >= n / 3 )) || sty=$on
    buf+=$'\e['$(( r + y ))';'$(( c + x ))'H'$sty$g$z
  done
  printf '%s' "$buf"
  return 0
}

__tt_pv_bg_close() {
  __tt_bg_settle
  (( ! bgcw )) || { printf '\e_Ga=d,d=A,q=2\e\\'; __tt_pv_bg_lost; }
  [[ -z $bgcut ]] || { rm -rf -- "$bgcut"; bgcut=''; }
}

__tt_pv_bg_save_behind() { __tt_pv_bg_save behind 2> /dev/null; }

__tt_pv_bg_save() {
  local img name lab note err REPLY
  local -a saved=() reply
  local -i lost=0
  [[ ${1-} == behind ]] || __tt_bg_settle
  (( ${#bgedit[@]} + ${#bgswap[@]} )) || return 0
  reply=("${!bgedit[@]}")
  __tt_sorted
  for img in "${reply[@]}"; do
    if ! __tt_bg_write "$img"; then
      __tt_label "${img%:*}"
      printf '%s\n' "ttheme: could not save the background of $REPLY" >&2
      lost=1
      continue
    fi
    __tt_in "${img%:*}" "${saved[@]}" || saved+=("${img%:*}")
  done
  [[ $mode != pin ]] || bgswap=()
  reply=("${!bgswap[@]}")
  __tt_sorted
  for name in "${reply[@]}"; do
    if ! err=$(__tt_cli image "$name" show "${bgswap[$name]}" 2>&1); then
      printf '%s\n' "$err" >&2
      lost=1
      continue
    fi
    __tt_in "$name" "${saved[@]}" || saved+=("$name")
  done
  if [[ ${1-} == behind ]]; then
    printf '%s\n' "${saved[*]}"
    return $lost
  fi
  for name in "${saved[@]}"; do
    __tt_label "$name"
    lab=$REPLY
    __tt_pv_shows "$name"
    img=$REPLY
    __tt_bg_file "$name"
    if [[ ! -r $TTHEME_DATA/backgrounds/$REPLY.conf ]]; then
      note="Background  $lab none"
    elif (( ${bgoff[$img]:-0} )); then
      note="Background  $lab off"
    else
      __tt_bg_label "$img"
      note="Background  $lab $REPLY"
    fi
    if __tt_color; then
      printf "${TTHEME_SGR[dim]}%s${TTHEME_SGR[reset]}\n" "$note"
    else
      printf '%s\n' "$note"
    fi
  done
  (( ! ${#saved[@]} )) || __tt_bg_saved "${saved[@]}"
  return $lost
}
