Unicode true
Name "Pocket Pet"
OutFile "..\dist\Pocket-Pet-0.1.4-Windows-x64-Setup.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\SPaDe\Pocket Pet"
SetCompressor /FINAL zlib
Icon "..\pet\assets\icon.ico"
UninstallIcon "..\pet\assets\icon.ico"
VIProductVersion 0.1.4.0
VIAddVersionKey "ProductName" "Pocket Pet"
VIAddVersionKey "FileDescription" "Pocket Pet for Windows"
VIAddVersionKey "ProductVersion" "0.1.4"
VIAddVersionKey "FileVersion" "0.1.4.0"
VIAddVersionKey "LegalCopyright" "SPaDe"
!include "MUI2.nsh"
!include "x64.nsh"
!define MUI_ABORTWARNING
!define MUI_ICON "..\pet\assets\icon.ico"
!define MUI_UNICON "..\pet\assets\icon.ico"
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Pocket Pet.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Start Pocket Pet"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_OK "Pocket Pet requires 64-bit Windows."
    Abort
  ${EndIf}
FunctionEnd
!macro EnsureClosed file tag
check_${tag}:
  IfFileExists "$INSTDIR\${file}" 0 done_${tag}
  ClearErrors
  FileOpen $0 "$INSTDIR\${file}" a
  IfErrors busy_${tag}
  FileClose $0
  Goto done_${tag}
busy_${tag}:
  MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Quit Pocket Pet from the tray, then choose Retry to update the app." IDRETRY check_${tag}
  Abort
done_${tag}:
!macroend
Section
  !insertmacro EnsureClosed "PocketPet.exe" legacy
  !insertmacro EnsureClosed "Pocket Pet.exe" current
  SetOutPath "$INSTDIR"
  File /r "app\*"
  Delete "$SMPROGRAMS\SPaDe Pocket Pet.lnk"
  Delete "$DESKTOP\SPaDe Pocket Pet.lnk"
  Delete "$INSTDIR\PocketPet.exe"
  Delete "$INSTDIR\resources\app\assets\starter.png"
  Delete "$INSTDIR\resources\app\assets\starter-nap.webp"
  Delete "$INSTDIR\resources\app\assets\spade-wordmark.png"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Pocket Pet.lnk" "$INSTDIR\Pocket Pet.exe" "" "$INSTDIR\resources\app\assets\icon.ico"
  CreateShortcut "$DESKTOP\Pocket Pet.lnk" "$INSTDIR\Pocket Pet.exe" "" "$INSTDIR\resources\app\assets\icon.ico"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SPaDePocketPet" "DisplayName" "Pocket Pet"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SPaDePocketPet" "DisplayVersion" "0.1.4"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SPaDePocketPet" "Publisher" "SPaDe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SPaDePocketPet" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SPaDePocketPet" "DisplayIcon" "$INSTDIR\resources\app\assets\icon.ico"
SectionEnd
Section "Uninstall"
  Delete "$DESKTOP\Pocket Pet.lnk"
  Delete "$SMPROGRAMS\Pocket Pet.lnk"
  Delete "$INSTDIR\LICENSE"
  Delete "$INSTDIR\LICENSES.chromium.html"
  Delete "$INSTDIR\Pocket Pet.exe"
  Delete "$INSTDIR\chrome_100_percent.pak"
  Delete "$INSTDIR\chrome_200_percent.pak"
  Delete "$INSTDIR\d3dcompiler_47.dll"
  Delete "$INSTDIR\dxcompiler.dll"
  Delete "$INSTDIR\electron_wer.dll"
  Delete "$INSTDIR\ffmpeg.dll"
  Delete "$INSTDIR\icudtl.dat"
  Delete "$INSTDIR\locales\en-GB.pak"
  Delete "$INSTDIR\locales\en-US.pak"
  Delete "$INSTDIR\resources\app\bark.js"
  Delete "$INSTDIR\resources\app\actions.js"
  Delete "$INSTDIR\resources\app\assets\icon.ico"
  Delete "$INSTDIR\resources\app\assets\icon.png"
  Delete "$INSTDIR\resources\app\assets\maple.png"
  Delete "$INSTDIR\resources\app\assets\Pocket-Pet-Cutout.png"
  Delete "$INSTDIR\resources\app\assets\Pocket-Pet-Nap.webp"
  Delete "$INSTDIR\resources\app\assets\spade-wordmark.png"
  Delete "$INSTDIR\resources\app\launch.html"
  Delete "$INSTDIR\resources\app\starter-refs.js"
  Delete "$INSTDIR\resources\app\nap.js"
  Delete "$INSTDIR\resources\app\companion.js"
  Delete "$INSTDIR\resources\app\main.js"
  Delete "$INSTDIR\resources\app\motion.js"
  Delete "$INSTDIR\resources\app\package.json"
  Delete "$INSTDIR\resources\app\pet.html"
  Delete "$INSTDIR\resources\app\photos.js"
  Delete "$INSTDIR\resources\app\preload.js"
  Delete "$INSTDIR\resources\app\studio.css"
  Delete "$INSTDIR\resources\app\studio.html"
  Delete "$INSTDIR\resources\app\studio.js"
  Delete "$INSTDIR\resources.pak"
  Delete "$INSTDIR\snapshot_blob.bin"
  Delete "$INSTDIR\v8_context_snapshot.bin"
  Delete "$INSTDIR\version"
  Delete "$INSTDIR\vk_swiftshader.dll"
  Delete "$INSTDIR\vk_swiftshader_icd.json"
  Delete "$INSTDIR\vulkan-1.dll"
  Delete "$INSTDIR\resources\app\assets\reactions\yawn.webp"
  Delete "$INSTDIR\resources\app\assets\reactions\bark.webp"
  Delete "$INSTDIR\resources\app\assets\reactions\eat.webp"
  Delete "$INSTDIR\resources\app\assets\reactions\sniff.webp"
  Delete "$INSTDIR\resources\app\assets\reactions\tilt.webp"
  Delete "$INSTDIR\resources\app\assets\reactions\alert.webp"
  Delete "$INSTDIR\resources\app\assets\reactions\stretch.webp"
  Delete "$INSTDIR\resources\app\assets\reactions\play.webp"
  Delete "$INSTDIR\resources\app\assets\reactions\shake.webp"
  Delete "$INSTDIR\resources\app\assets\reactions\zoom.webp"
  Delete "$INSTDIR\resources\app\assets\reactions\love.webp"
  RMDir "$INSTDIR\resources\app\assets\reactions"
  RMDir "$INSTDIR\resources\app\assets"
  RMDir "$INSTDIR\resources\app"
  RMDir "$INSTDIR\locales"
  RMDir "$INSTDIR\resources"
  Delete "$INSTDIR\Uninstall.exe"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SPaDePocketPet"
  RMDir "$INSTDIR"
SectionEnd
