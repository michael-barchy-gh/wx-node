cmake_minimum_required(VERSION 3.24...3.31)
project(wx_node LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)
if(MSVC)
    add_compile_options(/MP)
endif()

set(wxBUILD_SHARED OFF CACHE BOOL "" FORCE)
set(wxBUILD_USE_STATIC_RUNTIME ON CACHE BOOL "" FORCE)
set(wxBUILD_INSTALL OFF CACHE BOOL "" FORCE)
set(wxBUILD_PRECOMP ON CACHE STRING "" FORCE)
foreach(opt MEDIACTRL STC OPENGL RICHTEXT PROPGRID RIBBON AUI XRC
                        DEBUGREPORT WEBREQUEST)
    set(wxUSE_${opt} OFF CACHE BOOL "" FORCE)
endforeach()

if(APPLE)
    set(wxUSE_ZLIB builtin CACHE STRING "" FORCE)
    set(wxUSE_LIBICONV OFF CACHE BOOL "" FORCE)
endif()

if(UNIX AND NOT APPLE)
    set(WX_NODE_WEBVIEW_DEFAULT OFF)
else()
    set(WX_NODE_WEBVIEW_DEFAULT ON)
endif()
option(WX_NODE_WEBVIEW "Bind wxWebView (on Linux, the addon then requires WebKitGTK at run time)" ${WX_NODE_WEBVIEW_DEFAULT})
set(wxUSE_WEBVIEW ${WX_NODE_WEBVIEW} CACHE BOOL "" FORCE)
set(wxUSE_WEBVIEW_EDGE ${WIN32} CACHE BOOL "" FORCE)
set(wxUSE_WEBVIEW_EDGE_STATIC ${WIN32} CACHE BOOL "" FORCE)

include(FetchContent)
FetchContent_Declare(wxWidgets
    URL https://github.com/wxWidgets/wxWidgets/releases/download/v3.4.0/wxWidgets-3.4.0.tar.bz2
    URL_HASH SHA256=e23668b201f7be4379db70006e307414657a1739300c3720f5915947533031f9
    DOWNLOAD_EXTRACT_TIMESTAMP OFF
    EXCLUDE_FROM_ALL
)
FetchContent_MakeAvailable(wxWidgets)

if(WIN32)
    include(cmake/patch-direct2d.cmake)
    patch_direct2d("${wxwidgets_SOURCE_DIR}/src/msw/graphicsd2d.cpp" "${CMAKE_CURRENT_SOURCE_DIR}/src/direct2d-target.h")
endif()

add_library(${PROJECT_NAME} MODULE
    src/main.cpp
    src/constants.cpp
    src/app.cpp
    src/events.cpp
    src/windows.cpp
    src/capture.cpp
    src/destroy.cpp
    src/effects.cpp
    src/controls.cpp
    src/menus.cpp
    src/sizers.cpp
    src/dialogs.cpp
    src/containers.cpp
    src/images.cpp
    src/drawing.cpp
    src/webview.cpp
    ${CMAKE_JS_SRC}
)
target_compile_definitions(${PROJECT_NAME} PRIVATE
    NAPI_VERSION=8
    NAPI_CPP_EXCEPTIONS
    BUILDING_NODE_EXTENSION
)
target_include_directories(${PROJECT_NAME} PRIVATE ${CMAKE_JS_INC})
target_link_libraries(${PROJECT_NAME} PRIVATE ${CMAKE_JS_LIB} wx::html wx::core wx::base)
if(UNIX AND NOT APPLE)
    find_package(PkgConfig REQUIRED)
    pkg_check_modules(GTK3 REQUIRED IMPORTED_TARGET gtk+-3.0)
    target_link_libraries(${PROJECT_NAME} PRIVATE PkgConfig::GTK3)
endif()
if(WX_NODE_WEBVIEW)
    target_link_libraries(${PROJECT_NAME} PRIVATE wx::webview)
endif()
set_target_properties(${PROJECT_NAME} PROPERTIES PREFIX "" SUFFIX ".node")

if(WIN32)
    target_sources(${PROJECT_NAME} PRIVATE src/wx_node.manifest src/wx_node.rc)
endif()
if(MSVC)
    target_compile_options(${PROJECT_NAME} PRIVATE /utf-8 /W3)
    target_link_options(${PROJECT_NAME} PRIVATE /DELAYLOAD:NODE.EXE)
    target_link_libraries(${PROJECT_NAME} PRIVATE delayimp)
    if(CMAKE_JS_NODELIB_DEF AND CMAKE_JS_NODELIB_TARGET)
        execute_process(COMMAND ${CMAKE_AR} /def:${CMAKE_JS_NODELIB_DEF}
            /out:${CMAKE_JS_NODELIB_TARGET} ${CMAKE_STATIC_LINKER_FLAGS})
    endif()
endif()
if(APPLE)
    target_link_options(${PROJECT_NAME} PRIVATE -undefined dynamic_lookup)
endif()
