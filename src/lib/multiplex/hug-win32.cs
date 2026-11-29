using System;
using System.IO;
using System.Text;
using System.Threading;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Windows.Forms;

namespace HugAutomation
{
    class Program
    {
        [DllImport("user32.dll", SetLastError = true)]
        public static extern IntPtr OpenWindowStation(string lpszWinSta, bool fInherit, uint dwDesiredAccess);

        [DllImport("user32.dll", SetLastError = true)]
        public static extern bool SetProcessWindowStation(IntPtr hWinSta);

        [DllImport("user32.dll", SetLastError = true)]
        public static extern IntPtr OpenDesktop(string lpszDesktop, uint dwFlags, bool fInherit, uint dwDesiredAccess);

        [DllImport("user32.dll", SetLastError = true)]
        public static extern bool SetThreadDesktop(IntPtr hDesktop);

        public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        [DllImport("user32.dll")]
        static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

        [DllImport("user32.dll")]
        static extern bool SetCursorPos(int X, int Y);

        [DllImport("user32.dll")]
        static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, int dwExtraInfo);

        [DllImport("user32.dll")]
        static extern bool SetForegroundWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

        [DllImport("user32.dll")]
        static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);

        [DllImport("user32.dll")]
        static extern bool IsIconic(IntPtr hWnd);

        [DllImport("user32.dll")]
        static extern bool IsWindowVisible(IntPtr hWnd);

        [DllImport("user32.dll")]
        static extern IntPtr GetForegroundWindow();

        [DllImport("user32.dll")]
        static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

        [DllImport("user32.dll")]
        static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

        [DllImport("user32.dll")]
        static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);

        [DllImport("user32.dll")]
        static extern bool BringWindowToTop(IntPtr hWnd);

        [DllImport("user32.dll")]
        static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, int dwExtraInfo);

        [DllImport("kernel32.dll")]
        static extern uint GetCurrentThreadId();

        const uint MAXIMUM_ALLOWED = 0x02000000;
        const uint MOUSEEVENTF_LEFTDOWN = 0x0002;
        const uint MOUSEEVENTF_LEFTUP   = 0x0004;
        const uint MOUSEEVENTF_RIGHTDOWN = 0x0008;
        const uint MOUSEEVENTF_RIGHTUP  = 0x0010;
        const int SW_RESTORE = 9;
        const int SW_MAXIMIZE = 3;
        const int SW_SHOW = 5;

        const uint KEYEVENTF_KEYUP = 0x0002;
        const byte VK_CONTROL = 0x11;
        const byte VK_Z = 0x5A;

        static void AttachToInteractiveDesktop()
        {
            try
            {
                IntPtr hWs = OpenWindowStation("winsta0", false, MAXIMUM_ALLOWED);
                if (hWs != IntPtr.Zero) SetProcessWindowStation(hWs);
                IntPtr hDesk = OpenDesktop("default", 0, false, MAXIMUM_ALLOWED);
                if (hDesk != IntPtr.Zero) SetThreadDesktop(hDesk);
            }
            catch { }
        }

        static void Click(int x, int y, string type = "click")
        {
            SetCursorPos(x, y);
            Thread.Sleep(60);

            if (type == "right_click")
            {
                mouse_event(MOUSEEVENTF_RIGHTDOWN, 0, 0, 0, 0);
                Thread.Sleep(40);
                mouse_event(MOUSEEVENTF_RIGHTUP, 0, 0, 0, 0);
            }
            else if (type == "double_click")
            {
                mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0);
                Thread.Sleep(40);
                mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
                Thread.Sleep(100);
                mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0);
                Thread.Sleep(40);
                mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
            }
            else
            {
                mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0);
                Thread.Sleep(50);
                mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
            }
        }

        static void Drag(int x1, int y1, int x2, int y2, int steps = 20)
        {
            SetCursorPos(x1, y1);
            Thread.Sleep(60);
            mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0);
            Thread.Sleep(50);

            for (int i = 1; i <= steps; i++)
            {
                int currX = x1 + ((x2 - x1) * i) / steps;
                int currY = y1 + ((y2 - y1) * i) / steps;
                SetCursorPos(currX, currY);
                Thread.Sleep(15);
            }

            Thread.Sleep(50);
            mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
            Thread.Sleep(50);
        }

        static void PressCtrlZ()
        {
            keybd_event(VK_CONTROL, 0, 0, 0);
            Thread.Sleep(40);
            keybd_event(VK_Z, 0, 0, 0);
            Thread.Sleep(40);
            keybd_event(VK_Z, 0, KEYEVENTF_KEYUP, 0);
            Thread.Sleep(40);
            keybd_event(VK_CONTROL, 0, KEYEVENTF_KEYUP, 0);
        }

        static bool RestoreAndFocusWindow(IntPtr hWnd)
        {
            if (hWnd == IntPtr.Zero) return false;

            ShowWindow(hWnd, SW_RESTORE);
            ShowWindow(hWnd, SW_SHOW);
            ShowWindow(hWnd, SW_MAXIMIZE);
            BringWindowToTop(hWnd);

            IntPtr fg = GetForegroundWindow();
            uint unused;
            uint fgThread = GetWindowThreadProcessId(fg, out unused);
            uint myThread = GetCurrentThreadId();

            if (fgThread != myThread && fgThread != 0)
            {
                AttachThreadInput(myThread, fgThread, true);
                SetForegroundWindow(hWnd);
                AttachThreadInput(myThread, fgThread, false);
            }
            else
            {
                SetForegroundWindow(hWnd);
            }
            return true;
        }

        static bool FocusProcess(string namePattern)
        {
            IntPtr bestHwnd = IntPtr.Zero;

            EnumWindows((hWnd, lParam) =>
            {
                uint pid;
                GetWindowThreadProcessId(hWnd, out pid);
                StringBuilder sb = new StringBuilder(512);
                GetWindowText(hWnd, sb, 512);
                string title = sb.ToString().Trim();

                if (title.Length > 0)
                {
                    if (title.IndexOf("Toro Trader", StringComparison.OrdinalIgnoreCase) >= 0 ||
                        title.IndexOf(namePattern, StringComparison.OrdinalIgnoreCase) >= 0 ||
                        title.IndexOf("ProfitChart", StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        bestHwnd = hWnd;
                        return false;
                    }

                    try
                    {
                        string pName = Process.GetProcessById((int)pid).ProcessName;
                        if (pName.IndexOf(namePattern, StringComparison.OrdinalIgnoreCase) >= 0)
                        {
                            bestHwnd = hWnd;
                            return false;
                        }
                    }
                    catch { }
                }
                return true;
            }, IntPtr.Zero);

            if (bestHwnd != IntPtr.Zero)
            {
                return RestoreAndFocusWindow(bestHwnd);
            }

            return false;
        }

        static void RunOnInteractiveDesktop(Action action)
        {
            Thread t = new Thread(() =>
            {
                try
                {
                    IntPtr hWs = OpenWindowStation("winsta0", false, MAXIMUM_ALLOWED);
                    if (hWs != IntPtr.Zero) SetProcessWindowStation(hWs);
                    IntPtr hDesk = OpenDesktop("default", 0, false, MAXIMUM_ALLOWED);
                    if (hDesk != IntPtr.Zero) SetThreadDesktop(hDesk);
                }
                catch { }

                try
                {
                    action();
                }
                catch (Exception ex)
                {
                    File.AppendAllText(@"D:\Desenvolvimento\Projetos\multiplex-ia\hug_automation_err.log", "Action error: " + ex.ToString() + "\n");
                }
            });
            t.SetApartmentState(ApartmentState.STA);
            t.Start();
            t.Join();
        }

        static void EnsureToroOpenAndFocused()
        {
            RunOnInteractiveDesktop(() =>
            {
                // 1. Tenta focar via EnumWindows no Toro Trader
                bool focused = FocusProcess("Toro Trader");
                if (!focused)
                {
                    focused = FocusProcess("profitchart");
                }

                // 2. Garante abertura e foco disparando processo ou clicando no ícone do taskbar
                string toroPath = @"C:\Users\antho\AppData\Roaming\Nelogica\ToroTrader\profitchart.exe";
                if (File.Exists(toroPath))
                {
                    try { Process.Start(new ProcessStartInfo(toroPath) { UseShellExecute = true }); } catch { }
                }

                // Clica no ícone do taskbar do Toro Trader (X=445, Y=700)
                Click(445, 700, "click");
                Thread.Sleep(300);

                FocusProcess("Toro Trader");
                Thread.Sleep(200);
            });
        }

        static bool CaptureScreenToFile(string outputPath)
        {
            bool success = false;
            RunOnInteractiveDesktop(() =>
            {
                Rectangle bounds = Screen.PrimaryScreen.Bounds;
                using (Bitmap bmp = new Bitmap(bounds.Width, bounds.Height, PixelFormat.Format32bppArgb))
                {
                    using (Graphics g = Graphics.FromImage(bmp))
                    {
                        g.CopyFromScreen(bounds.Location, Point.Empty, bounds.Size, CopyPixelOperation.SourceCopy);
                    }
                    string dir = Path.GetDirectoryName(outputPath);
                    if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir))
                    {
                        Directory.CreateDirectory(dir);
                    }
                    bmp.Save(outputPath, ImageFormat.Png);
                }
                success = true;
            });
            return success;
        }

        [STAThread]
        static void Main(string[] args)
        {
            if (args.Length == 0) return;

            string cmd = args[0].ToLowerInvariant();

            try
            {
                if (cmd == "screenshot" && args.Length >= 2)
                {
                    string outPath = args[1];
                    bool ok = CaptureScreenToFile(outPath);
                    Environment.Exit(ok ? 0 : 1);
                }
                else if (cmd == "click" && args.Length >= 3)
                {
                    int x = int.Parse(args[1]);
                    int y = int.Parse(args[2]);
                    string type = args.Length >= 4 ? args[3] : "click";
                    RunOnInteractiveDesktop(() => Click(x, y, type));
                }
                else if (cmd == "drag" && args.Length >= 5)
                {
                    int x1 = int.Parse(args[1]);
                    int y1 = int.Parse(args[2]);
                    int x2 = int.Parse(args[3]);
                    int y2 = int.Parse(args[4]);
                    int steps = args.Length >= 6 ? int.Parse(args[5]) : 20;
                    RunOnInteractiveDesktop(() => Drag(x1, y1, x2, y2, steps));
                }
                else if (cmd == "focus" && args.Length >= 2)
                {
                    string target = args[1];
                    if (target.IndexOf("profitchart", StringComparison.OrdinalIgnoreCase) >= 0 ||
                        target.IndexOf("toro", StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        EnsureToroOpenAndFocused();
                    }
                    else
                    {
                        RunOnInteractiveDesktop(() => FocusProcess(target));
                    }
                }
                else if (cmd == "toro_focus")
                {
                    EnsureToroOpenAndFocused();
                }
                else if (cmd == "toro_compra")
                {
                    EnsureToroOpenAndFocused();
                    Thread.Sleep(300);

                    int targetX = args.Length >= 3 ? int.Parse(args[1]) : 1092;
                    int targetY = args.Length >= 3 ? int.Parse(args[2]) : 350;
                    RunOnInteractiveDesktop(() => Click(targetX, targetY, "click"));
                }
                else if (cmd == "toro_venda")
                {
                    EnsureToroOpenAndFocused();
                    Thread.Sleep(300);

                    int targetX = args.Length >= 3 ? int.Parse(args[1]) : 1172;
                    int targetY = args.Length >= 3 ? int.Parse(args[2]) : 350;
                    RunOnInteractiveDesktop(() => Click(targetX, targetY, "click"));
                }
                else if (cmd == "toro_zerar")
                {
                    EnsureToroOpenAndFocused();
                    Thread.Sleep(300);

                    RunOnInteractiveDesktop(() =>
                    {
                        Click(1132, 398, "click");
                        Thread.Sleep(100);
                        Click(1132, 425, "click");
                        Thread.Sleep(100);
                        PressCtrlZ();
                    });
                }
            }
            catch (Exception ex)
            {
                File.AppendAllText(@"D:\Desenvolvimento\Projetos\multiplex-ia\hug_automation_err.log", ex.ToString() + "\n");
                Environment.Exit(1);
            }
        }
    }
}
