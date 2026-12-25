Unicode True
RequestExecutionLevel user
ManifestDPIAware true
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"
!include "x64.nsh"

!define NAME "CRM de Ventas"
!define PROGRAM "CRM de Ventas.exe"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\CRMdeVentas"
!define MUI_ICON "..\desktop\ventas.ico"
!define MUI_UNICON "..\desktop\ventas.ico"
!define MUI_ABORTWARNING
!define MUI_COMPONENTSPAGE_SMALLDESC
!define MUI_COMPONENTSPAGE_TEXT_TOP "Elige los componentes para este usuario de Windows. La aplicación funciona sin conexión y conserva los datos en este equipo."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${PROGRAM}"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir CRM de Ventas"
!define MUI_FINISHPAGE_TITLE "CRM de Ventas está listo"
!define MUI_FINISHPAGE_TEXT "Puedes abrirlo desde el menú Inicio.$\r$\n$\r$\nLa sección Ayuda incluye una demostración con datos de prueba. Tus registros reales se guardan por separado."
!define MUI_UNCONFIRMPAGE_TEXT_TOP "Se desinstalará la aplicación para este usuario. La base de ventas y sus respaldos se conservarán en la carpeta de datos del usuario."
Name "${NAME}"
OutFile "${RESULT}"
InstallDir "$LOCALAPPDATA\Programs\CRM de Ventas"
ShowInstDetails nevershow
ShowUninstDetails nevershow
SetCompressor /SOLID lzma
SetCompressorDictSize 32
BrandingText "CRM de Ventas  ·  ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=1034 "ProductName" "${NAME}"
VIAddVersionKey /LANG=1034 "FileDescription" "Instalador de CRM de Ventas"
VIAddVersionKey /LANG=1034 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1034 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=1034 "LegalCopyright" "CRM de Ventas"
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"

Var Extraer
Function .onInit
  SetShellVarContext current
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "CRM de Ventas requiere Windows de 64 bits." /SD IDOK
    Abort
  ${EndIf}
  SetRegView 64
  StrCpy $Extraer "0"
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/EXTRAER" $1
  ${IfNot} ${Errors}
    StrCpy $Extraer "1"
  ${EndIf}
FunctionEnd

!macro checkClosed
  IfFileExists "$INSTDIR\${PROGRAM}" 0 done
  retry:
  ClearErrors
  FileOpen $1 "$INSTDIR\${PROGRAM}" a
  IfErrors occupied
  FileClose $1
  Goto done
  occupied:
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Cierra CRM de Ventas para continuar y vuelve a intentarlo." /SD IDCANCEL IDRETRY retry
    Abort
  done:
!macroend

Section "Aplicación y motor de base de datos" SProgram
  SectionIn RO
  !insertmacro checkClosed
  SetOutPath "$INSTDIR"
  SetOverwrite on
  File /r /x "*.log" "${STAGE}\*.*"
  ${If} $Extraer != "1"
    WriteUninstaller "$INSTDIR\Desinstalar.exe"
    CreateShortcut "$SMPROGRAMS\${NAME}.lnk" "$INSTDIR\${PROGRAM}"
    WriteRegStr HKCU "${KEY}" "DisplayName" "${NAME}"
    WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
    WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\${PROGRAM}"
    WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
    WriteRegStr HKCU "${KEY}" "UninstallString" '$\"$INSTDIR\Desinstalar.exe$\"'
    WriteRegStr HKCU "${KEY}" "QuietUninstallString" '$\"$INSTDIR\Desinstalar.exe$\" /S'
    WriteRegDWORD HKCU "${KEY}" "NoModify" 1
    WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
    WriteRegDWORD HKCU "${KEY}" "EstimatedSize" ${KILOBYTES}
  ${EndIf}
SectionEnd
Section "Acceso directo en el escritorio" SShortcut
  ${If} $Extraer != "1"
    CreateShortcut "$DESKTOP\${NAME}.lnk" "$INSTDIR\${PROGRAM}"
  ${EndIf}
SectionEnd

!insertmacro MUI_FUNCTION_DESCRIPTION_BEGIN
  !insertmacro MUI_DESCRIPTION_TEXT ${SProgram} "Ventas de contado y a crédito, cobranza, clientes, catálogo, reportes y SQLite. No se requiere un servidor."
  !insertmacro MUI_DESCRIPTION_TEXT ${SShortcut} "Crea un acceso directo en el escritorio de este usuario."
!insertmacro MUI_FUNCTION_DESCRIPTION_END

Section "Uninstall"
  SetRegView 64
  SetShellVarContext current
  !insertmacro checkClosed
  Delete "$DESKTOP\${NAME}.lnk"
  Delete "$SMPROGRAMS\${NAME}.lnk"
  DeleteRegKey HKCU "${KEY}"
  !include "${CLEANLIST}"
  Delete "$INSTDIR\Desinstalar.exe"
  RMDir "$INSTDIR\locales"
  RMDir "$INSTDIR\resources"
  RMDir "$INSTDIR"
SectionEnd

