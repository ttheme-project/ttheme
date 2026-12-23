PROMPT='%F{2}%~%f %F{5}❯%f '
unsetopt prompt_sp prompt_cr

git() {
  print -P '## %F{2}main%f...%F{1}origin/main%f'
  print -P '%F{1} M%f src/app.ts'
  print -P '%F{1}??%f notes.md'
}

ls() {
  print -P '%B%F{4}docs/%f%b  %B%F{4}src/%f%b  %B%F{2}setup.sh*%f%b  README.md'
}

cd ~
clear
