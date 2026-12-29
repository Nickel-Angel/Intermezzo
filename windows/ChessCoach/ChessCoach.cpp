// ChessCoach.cpp : Defines the entry point for the application.
//

#include "pch.h"
#include "ChessCoach.h"
#include "winrt/Microsoft.UI.Interop.h"

#include "AutolinkedNativeModules.g.h"

#include "NativeModules.h"
#include <MddBootstrap.h>
#include <WindowsAppSDK-VersionInfo.h>

// A PackageProvider containing any turbo modules you define within this app project
struct CompReactPackageProvider
    : winrt::implements<CompReactPackageProvider, winrt::Microsoft::ReactNative::IReactPackageProvider> {
 public: // IReactPackageProvider
  void CreatePackage(winrt::Microsoft::ReactNative::IReactPackageBuilder const &packageBuilder) noexcept {
    AddAttributedModules(packageBuilder, true);
  }
};

// The entry point of the Win32 application
_Use_decl_annotations_ int CALLBACK WinMain(HINSTANCE instance, HINSTANCE, PSTR /* commandLine */, int showCmd) try {
  // Load the Windows App SDK runtime when running the unpackaged executable.
  winrt::check_hresult(MddBootstrapInitialize(WINDOWSAPPSDK_RELEASE_MAJORMINOR, nullptr, PACKAGE_VERSION{}));
  struct RuntimeLifetime { ~RuntimeLifetime() { MddBootstrapShutdown(); } } runtime;
  // Initialize WinRT
  winrt::init_apartment(winrt::apartment_type::single_threaded);

  // Enable per monitor DPI scaling
  SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);

  // Find the path hosting the app exe file
  WCHAR appDirectory[MAX_PATH];
  GetModuleFileNameW(NULL, appDirectory, MAX_PATH);
  PathCchRemoveFileSpec(appDirectory, MAX_PATH);

  // Create a ReactNativeWin32App with the ReactNativeAppBuilder
  auto reactNativeWin32App{winrt::Microsoft::ReactNative::ReactNativeAppBuilder().Build()};

  // Configure the initial InstanceSettings for the app's ReactNativeHost
  auto settings{reactNativeWin32App.ReactNativeHost().InstanceSettings()};
  // Register any autolinked native modules
  RegisterAutolinkedNativeModulePackages(settings.PackageProviders());
  // Register any native modules defined within this app project
  settings.PackageProviders().Append(winrt::make<CompReactPackageProvider>());

#if BUNDLE
  // Load the JS bundle from a file (not Metro):
  // Set the path (on disk) where the .bundle file is located
  settings.BundleRootPath(std::wstring(L"file://").append(appDirectory).append(L"\\Bundle\\").c_str());
  // Set the name of the bundle file (without the .bundle extension)
  settings.JavaScriptBundleFile(L"index.windows");
  // Disable hot reload
  settings.UseFastRefresh(false);
#else
  // Load the JS bundle from Metro
  settings.JavaScriptBundleFile(L"index");
  // Enable hot reload
  settings.UseFastRefresh(true);
#endif
#if _DEBUG
  // For Debug builds
  // Enable Direct Debugging of JS
  settings.UseDirectDebugger(true);
  // Enable the Developer Menu
  settings.UseDeveloperSupport(true);
#else
  // For Release builds:
  // Disable Direct Debugging of JS
  settings.UseDirectDebugger(false);
  // Disable the Developer Menu
  settings.UseDeveloperSupport(false);
#endif

  // Get the AppWindow so we can configure its initial title and size
  auto appWindow{reactNativeWin32App.AppWindow()};
  appWindow.Title(L"Intermezzo");
  const auto hwnd = winrt::Microsoft::UI::GetWindowFromWindowId(appWindow.Id());
  const auto windowDpi = GetDpiForWindow(hwnd);
  const auto setIcon = [&](WPARAM kind, int metric) {
    const int size = GetSystemMetricsForDpi(metric, windowDpi);
    const auto icon = LoadImageW(instance, MAKEINTRESOURCEW(IDI_ICON1), IMAGE_ICON, size, size, LR_SHARED);
    if (icon) SendMessageW(hwnd, WM_SETICON, kind, reinterpret_cast<LPARAM>(icon));
  };
  setIcon(ICON_BIG, SM_CXICON);
  setIcon(ICON_SMALL, SM_CXSMICON);

  // AppWindow uses physical pixels. Size the client for the current display.
  const auto dpi = static_cast<int>(GetDpiForSystem());
  RECT workArea{};
  if (SystemParametersInfoW(SPI_GETWORKAREA, 0, &workArea, 0)) {
    const int width = (std::min)(MulDiv(1340, dpi, 96), static_cast<int>(workArea.right - workArea.left) - 24);
    const int height = (std::min)(MulDiv(890, dpi, 96), static_cast<int>(workArea.bottom - workArea.top) - 24);
    appWindow.MoveAndResize({static_cast<int>(workArea.left + (workArea.right - workArea.left - width) / 2),
                             static_cast<int>(workArea.top + (workArea.bottom - workArea.top - height) / 2), width, height});
  }

  // Get the ReactViewOptions so we can set the initial RN component to load
  auto viewOptions{reactNativeWin32App.ReactViewOptions()};
  viewOptions.ComponentName(L"Intermezzo");

  // Start the app
  reactNativeWin32App.Start();
  return 0;
}

catch (winrt::hresult_error const& error) {
  MessageBoxW(nullptr, error.message().c_str(), L"Intermezzo", MB_OK | MB_ICONERROR);
  return 1;
}
catch (std::exception const& error) {
  MessageBoxA(nullptr, error.what(), "Intermezzo", MB_OK | MB_ICONERROR);
  return 1;
}
