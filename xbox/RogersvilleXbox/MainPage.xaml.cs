using System;
using System.Globalization;
using System.Linq;
using Microsoft.UI.Xaml.Controls;
using Microsoft.Web.WebView2.Core;
using Windows.Gaming.Input;
using Windows.UI;
using Windows.UI.ViewManagement;
using Windows.UI.Xaml;
using Windows.UI.Xaml.Controls;
using Windows.UI.Xaml.Media;

namespace RogersvilleXbox
{
    public sealed partial class MainPage : Page
    {
        private const string LocalHost = "rogersville.local";
        private WebView2 webView;
        private bool pageReady;
        private bool inputScriptInFlight;
        private DateTime lastInputPush = DateTime.MinValue;

        public MainPage()
        {
            InitializeComponent();
            NavigationCacheMode = Windows.UI.Xaml.Navigation.NavigationCacheMode.Disabled;
            ApplicationView.GetForCurrentView().SetDesiredBoundsMode(ApplicationViewBoundsMode.UseCoreWindow);
            Unloaded += OnUnloaded;
            InitializeWebView();
        }

        private async void InitializeWebView()
        {
            try
            {
                webView = new WebView2
                {
                    Background = new SolidColorBrush(Color.FromArgb(255, 16, 16, 16))
                };

                await webView.EnsureCoreWebView2Async();
                var core = webView.CoreWebView2;
                if (core == null)
                    throw new InvalidOperationException("Xbox WebView2 did not initialize.");

                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.AreDevToolsEnabled = true;
                core.SetVirtualHostNameToFolderMapping(
                    LocalHost,
                    "WebCode",
                    CoreWebView2HostResourceAccessKind.Allow);

                core.ProcessFailed += OnWebViewProcessFailed;
                webView.NavigationCompleted += OnNavigationCompleted;

                Content = webView;
                webView.Focus(FocusState.Programmatic);
                webView.Source = new Uri("https://" + LocalHost + "/index.html?platform=xbox");
            }
            catch (Exception ex)
            {
                StatusText.Text = "Could not start the Xbox game shell.\n" + ex.Message;
            }
        }

        private void OnNavigationCompleted(WebView2 sender, CoreWebView2NavigationCompletedEventArgs args)
        {
            pageReady = args.IsSuccess;
            if (!args.IsSuccess)
                StatusText.Text = "The game files could not load: " + args.WebErrorStatus;
            else
                CompositionTarget.Rendering += OnRendering;
        }

        // Read the controller in native UWP code, then hand the standard layout to the
        // existing JavaScript input adapter. This avoids relying on WebView Gamepad support.
        private async void OnRendering(object sender, object args)
        {
            if (!pageReady || webView?.CoreWebView2 == null || inputScriptInFlight)
                return;

            var now = DateTime.UtcNow;
            if (now - lastInputPush < TimeSpan.FromMilliseconds(33))
                return;
            lastInputPush = now;

            string script;
            var pad = Gamepad.Gamepads.FirstOrDefault();
            if (pad == null)
            {
                script = "window.__nativeXboxGamepad = null;";
            }
            else
            {
                var reading = pad.GetCurrentReading();
                var buttons = new double[16];
                var pressed = reading.Buttons;
                buttons[0] = Has(pressed, GamepadButtons.A) ? 1 : 0;
                buttons[1] = Has(pressed, GamepadButtons.B) ? 1 : 0;
                buttons[2] = Has(pressed, GamepadButtons.X) ? 1 : 0;
                buttons[3] = Has(pressed, GamepadButtons.Y) ? 1 : 0;
                buttons[4] = Has(pressed, GamepadButtons.LeftShoulder) ? 1 : 0;
                buttons[5] = Has(pressed, GamepadButtons.RightShoulder) ? 1 : 0;
                buttons[6] = reading.LeftTrigger;
                buttons[7] = reading.RightTrigger;
                buttons[14] = Has(pressed, GamepadButtons.DPadLeft) ? 1 : 0;
                buttons[15] = Has(pressed, GamepadButtons.DPadRight) ? 1 : 0;

                var axes = new[]
                {
                    reading.LeftThumbstickX,
                    reading.LeftThumbstickY,
                    reading.RightThumbstickX,
                    reading.RightThumbstickY
                };
                var axisText = string.Join(",", axes.Select(Format));
                var buttonText = string.Join(",", buttons.Select(Format));
                script = "window.__nativeXboxGamepad = {connected:true,mapping:'standard'," +
                         "axes:[" + axisText + "],buttons:[" + buttonText + "]};";
            }

            inputScriptInFlight = true;
            try
            {
                await webView.ExecuteScriptAsync(script);
            }
            catch
            {
                // Navigation or suspension can invalidate an in-flight input update.
            }
            finally
            {
                inputScriptInFlight = false;
            }
        }

        private static bool Has(GamepadButtons value, GamepadButtons flag)
        {
            return (value & flag) == flag;
        }

        private static string Format(double value)
        {
            return value.ToString("0.###", CultureInfo.InvariantCulture);
        }

        private void OnWebViewProcessFailed(CoreWebView2 sender, CoreWebView2ProcessFailedEventArgs args)
        {
            pageReady = false;
            StatusText.Text = "The game renderer stopped. Close and relaunch the app to retry.";
        }

        private void OnUnloaded(object sender, RoutedEventArgs e)
        {
            CompositionTarget.Rendering -= OnRendering;
            pageReady = false;
            if (webView != null)
            {
                webView.NavigationCompleted -= OnNavigationCompleted;
                if (webView.CoreWebView2 != null)
                    webView.CoreWebView2.ProcessFailed -= OnWebViewProcessFailed;
                webView.Close();
                webView = null;
            }
        }
    }
}
