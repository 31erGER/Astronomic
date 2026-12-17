; Removes the "start at login" entry, but not while an update replaces the old version.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "app.astronomic"
  ${endIf}
!macroend
