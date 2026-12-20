clear
print -P "%F{2}~%f %F{5}❯%f ttheme use $1"
ttheme use $1
print -P "%F{2}~%f %F{5}❯%f git status -sb"
print -P "## %F{2}main%f...%F{1}origin/main%f"
print -P "%F{1} M%f src/app.ts"
print -P "%F{1}??%f notes.md"
print -P "%F{2}~%f %F{5}❯%f ls -F"
print -P "%B%F{4}docs/%f%b  %B%F{4}src/%f%b  %B%F{2}setup.sh*%f%b  README.md"
print -nP "%F{2}~%f %F{5}❯%f "
