source "$TTHEME_CODE/adapters/_startup.bash"

__tt_contour_wired() { __tt_in contour "${TTHEME_TERMINALS[@]}"; }

__tt_keepable() { __tt_contour_wired; }
