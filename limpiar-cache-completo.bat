@echo off
echo ========================================
echo   LIMPIEZA COMPLETA DE CACHE GRADLE
echo ========================================
echo.
echo ADVERTENCIA: Esto eliminara TODO el cache de Gradle.
echo Esto puede tomar varios minutos en reconstruirse.
echo.
pause

echo [1/4] Deteniendo todos los daemons de Gradle...
cd android
if exist gradlew.bat (
    gradlew.bat --stop >nul 2>&1
)
cd ..
timeout /t 2 >nul
echo Daemons detenidos.
echo.

echo [2/4] Eliminando cache completo de Gradle...
if exist "%USERPROFILE%\.gradle\caches" (
    echo   Eliminando cache completo (esto puede tardar)...
    rmdir /s /q "%USERPROFILE%\.gradle\caches" 2>nul
    echo   - Cache completo eliminado
) else (
    echo   - Cache no encontrado
)
echo.

echo [3/4] Eliminando daemons de Gradle...
if exist "%USERPROFILE%\.gradle\daemon" (
    rmdir /s /q "%USERPROFILE%\.gradle\daemon" 2>nul
    echo   - Daemons eliminados
) else (
    echo   - Daemons no encontrados
)
echo.

echo [4/4] Limpiando carpetas de build del proyecto...
if exist "android\.gradle" (
    rmdir /s /q "android\.gradle" 2>nul
    echo   - android\.gradle eliminado
)
if exist "android\build" (
    rmdir /s /q "android\build" 2>nul
    echo   - android\build eliminado
)
if exist "android\app\build" (
    rmdir /s /q "android\app\build" 2>nul
    echo   - android\app\build eliminado
)
echo.

echo ========================================
echo   LIMPIEZA COMPLETA FINALIZADA
echo ========================================
echo.
echo Ahora ejecuta: ejecutar-app.bat
echo.
pause

