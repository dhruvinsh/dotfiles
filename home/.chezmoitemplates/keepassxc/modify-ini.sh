#!/bin/sh
exec awk '
function pin(sec, key, val) { n++; secs[n] = sec; keys[n] = key; vals[n] = val }
function flush(sec,   i) {
  for (i = 1; i <= n; i++)
    if (secs[i] == sec && !(i in done)) { print keys[i] "=" vals[i]; done[i] = 1 }
}
function blank_lines() { while (blanks > 0) { print ""; blanks-- } }
BEGIN {
  pin("Browser", "Enabled", "true")
  pin("Browser", "AlwaysAllowAccess", "false")
  pin("FdoSecrets", "Enabled", "false")
  pin("GUI", "ShowTrayIcon", "true")
  pin("GUI", "MinimizeOnClose", "true")
{{- if eq .chezmoi.os "linux" }}
  pin("GUI", "MinimizeToTray", "true")
{{- end }}
  cur = ""
}
/^[ \t]*$/ { blanks++; next }
/^\[.*\]$/ {
  flush(cur)
  blank_lines()
  cur = substr($0, 2, length($0) - 2)
  print
  next
}
{
  blank_lines()
  eq = index($0, "=")
  if (eq > 0) {
    k = substr($0, 1, eq - 1)
    for (i = 1; i <= n; i++)
      if (secs[i] == cur && keys[i] == k) { $0 = k "=" vals[i]; done[i] = 1 }
  }
  print
}
END {
  flush(cur)
  for (i = 1; i <= n; i++) {
    if (i in done) continue
    if (!(secs[i] in opened)) {
      if (NR > 0 || added) print ""
      print "[" secs[i] "]"
      opened[secs[i]] = 1
      added = 1
    }
    print keys[i] "=" vals[i]
    done[i] = 1
  }
}
'
