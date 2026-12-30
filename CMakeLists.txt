cmake_minimum_required(VERSION 3.24...3.31)
project(wx_node LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)
if(MSVC)
  add_compile_options(/MP)
endif()

# --- wxWidgets, built from source and linked statically so that a prebuilt
#     binary does not need wxWidgets on the user's machine ---
set(wxBUILD_SHARED OFF CACHE BOOL "" FORCE)
set(wxBUILD_USE_STATIC_RUNTIME ON CACHE BOOL "" FORCE)
set(wxBUILD_INSTALL OFF CACHE BOOL "" FORCE)
set(wxBUILD_PRECOMP ON CACHE STRING "" FORCE)
# Not bound yet: leaving these out makes the build faster and the binary smaller
foreach(opt WEBVIEW MEDIACTRL STC OPENGL RICHTEXT PROPGRID RIBBON AUI XRC
            DEBUGREPORT WEBREQUEST)
  set(wxUSE_${opt} OFF CACHE BOOL "" FORCE)
endforeach()

include(FetchContent)
FetchContent_Declare(wxWidgets
  URL https://github.com/wxWidgets/wxWidgets/releases/download/v3.4.0/wxWidgets-3.4.0.tar.bz2
  URL_HASH SHA256=e23668b201f7be4379db70006e307414657a1739300c3720f5915947533031f9
  DOWNLOAD_EXTRACT_TIMESTAMP OFF
  EXCLUDE_FROM_ALL
)
FetchContent_MakeAvailable(wxWidgets)

# --- The addon ---
add_library(${PROJECT_NAME} MODULE
  src/main.cpp
  src/app.cpp
  src/events.cpp
  src/windows.cpp
  src/controls.cpp
  src/menus.cpp
  src/sizers.cpp
  src/dialogs.cpp
  ${CMAKE_JS_SRC}
)
target_compile_definitions(${PROJECT_NAME} PRIVATE
  NAPI_VERSION=8
  NAPI_CPP_EXCEPTIONS
  BUILDING_NODE_EXTENSION
)
target_include_directories(${PROJECT_NAME} PRIVATE ${CMAKE_JS_INC})
target_link_libraries(${PROJECT_NAME} PRIVATE ${CMAKE_JS_LIB} wx::core wx::base)
set_target_properties(${PROJECT_NAME} PROPERTIES PREFIX "" SUFFIX ".node")

if(WIN32)
  # Embedded as resource 2, see EnableVisualStyles() in src/app.cpp
  target_sources(${PROJECT_NAME} PRIVATE src/wx_node.manifest src/wx_node.rc)
endif()
if(MSVC)
  target_compile_options(${PROJECT_NAME} PRIVATE /utf-8 /W3)
  if(CMAKE_JS_NODELIB_DEF AND CMAKE_JS_NODELIB_TARGET)
    execute_process(COMMAND ${CMAKE_AR} /def:${CMAKE_JS_NODELIB_DEF}
      /out:${CMAKE_JS_NODELIB_TARGET} ${CMAKE_STATIC_LINKER_FLAGS})
  endif()
endif()
if(APPLE)
  # Node-API symbols are resolved from the node executable at load time
  target_link_options(${PROJECT_NAME} PRIVATE -undefined dynamic_lookup)
endif()
