cmake_minimum_required(VERSION 3.25)

set(project_metadata "${CMAKE_CURRENT_SOURCE_DIR}/../pyproject.toml")
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS "${project_metadata}")
file(STRINGS "${project_metadata}" version_line REGEX "^version = " LIMIT_COUNT 1)
if(NOT version_line MATCHES "^version = \"(([0-9]+\\.[0-9]+\\.[0-9]+)(-beta\\.([0-9]+))?)\"$")
  message(FATAL_ERROR "Unsupported application version in pyproject.toml: ${version_line}")
endif()
set(native_version "${CMAKE_MATCH_1}")
set(base_version "${CMAKE_MATCH_2}")
set(revision "${CMAKE_MATCH_4}")
if(revision STREQUAL "")
  set(revision 0)
endif()
set(assembly_version "${base_version}.${revision}")
string(REPLACE "." "," resource_version "${assembly_version}")

project(CodexLBNative VERSION ${base_version} LANGUAGES CXX RC)

if(NOT WIN32)
  message(FATAL_ERROR "The XA Codex LB desktop host targets Windows only.")
endif()

if(NOT DEFINED WEBVIEW2_SDK_ROOT)
  message(FATAL_ERROR "WEBVIEW2_SDK_ROOT must point to an extracted Microsoft.Web.WebView2 NuGet package.")
endif()

set(WEBVIEW2_INCLUDE_DIR "${WEBVIEW2_SDK_ROOT}/build/native/include")
set(WEBVIEW2_STATIC_LOADER "${WEBVIEW2_SDK_ROOT}/build/native/x64/WebView2LoaderStatic.lib")
if(NOT EXISTS "${WEBVIEW2_INCLUDE_DIR}/WebView2.h")
  message(FATAL_ERROR "WebView2.h was not found under ${WEBVIEW2_INCLUDE_DIR}")
endif()
if(NOT EXISTS "${WEBVIEW2_STATIC_LOADER}")
  message(FATAL_ERROR "The x64 static WebView2 loader was not found: ${WEBVIEW2_STATIC_LOADER}")
endif()

set(XA_WINDOWS_ICON "${CMAKE_CURRENT_SOURCE_DIR}/assets/icons/windows/app.ico")
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS "${XA_WINDOWS_ICON}")
file(SHA256 "${XA_WINDOWS_ICON}" XA_ICON_SHA256)
configure_file(resources/codex-lb.rc codex-lb.rc @ONLY)
configure_file(resources/app.manifest app.manifest @ONLY)

add_executable(codex_lb_native WIN32
  src/main.cpp
  "${CMAKE_CURRENT_BINARY_DIR}/codex-lb.rc"
  "${CMAKE_CURRENT_BINARY_DIR}/app.manifest"
)
if(CMAKE_HOST_WIN32)
    add_custom_command(TARGET codex_lb_native POST_BUILD
        COMMAND powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass
            -File "${CMAKE_CURRENT_SOURCE_DIR}/tools/verify_windows_icon.ps1"
            -Executable "$<TARGET_FILE:codex_lb_native>" -Icon "${XA_WINDOWS_ICON}"
        VERBATIM)
endif()

set_target_properties(codex_lb_native PROPERTIES
  OUTPUT_NAME "Codex LB"
  CXX_STANDARD 17
  CXX_STANDARD_REQUIRED YES
  CXX_EXTENSIONS NO
  MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>"
)

target_compile_definitions(codex_lb_native PRIVATE
  UNICODE
  _UNICODE
  WIN32_LEAN_AND_MEAN
  NOMINMAX
  CODEX_LB_NATIVE_VERSION=L"${native_version}"
)

target_include_directories(codex_lb_native PRIVATE
  "${CMAKE_CURRENT_SOURCE_DIR}/include"
  "${CMAKE_CURRENT_SOURCE_DIR}/resources"
  "${WEBVIEW2_INCLUDE_DIR}"
)

target_compile_options(codex_lb_native PRIVATE
  $<$<CXX_COMPILER_ID:MSVC>:/W4 /permissive- /EHsc /utf-8>
)

target_link_libraries(codex_lb_native PRIVATE
  "${WEBVIEW2_STATIC_LOADER}"
  advapi32
  comctl32
  dwmapi
  ole32
  shell32
  shlwapi
  user32
  winhttp
  ws2_32
)
