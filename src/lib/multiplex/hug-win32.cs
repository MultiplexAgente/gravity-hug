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

        const uint MOUSEEVENTF_LEFTDOWN = 0x0002;
        const uint MOUSEEVENTF_LEFTUP   = 0x0004;
        const uint MOUSEEVENTF_RIGHTDOWN = 0x0008;
        const uint MOUSEEVENTF_RIGHTUP  = 0x0010;
        const int SW_HIDE = 0;
        const int SW_SHOWNORMAL = 1;
        const int SW_SHOWMINIMIZED = 2;
        const int SW_MAXIMIZE = 3;
        const int SW_SHOWNOACTIVATE = 4;
        const int SW_SHOW = 5;
        const int SW_MINIMIZE = 6;
        const int SW_SHOWNA = 8;
        const int SW_RESTORE = 9;

        const uint KEYEVENTF_KEYUP = 0x0002;
        const byte VK_CONTROL = 0x11;
        const byte VK_RETURN = 0x0D;
        const byte VK_ESCAPE = 0x1B;
        const byte VK_TAB = 0x09;
        const byte VK_Z = 0x5A;

        static void Click(int x, int y, string type = "click")
        {
            SetCursorPos(x, y);
            Thread.Sleep(50);

            if (type == "right_click")
            {
                mouse_event(MOUSEEVENTF_RIGHTDOWN, 0, 0, 0, 0);
                Thread.Sleep(30);
                mouse_event(MOUSEEVENTF_RIGHTUP, 0, 0, 0, 0);
            }
            else if (type == "double_click")
            {
                mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0);
                Thread.Sleep(30);
                mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
                Thread.Sleep(100);
                mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0);
                Thread.Sleep(30);
                mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
            }
            else
            {
                mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0);
                Thread.Sleep(30);
                mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
            }
        }

        static void Drag(int x1, int y1, int x2, int y2, int steps = 20)
        {
            SetCursorPos(x1, y1);
            Thread.Sleep(60);
            mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0);
            Thread.Sleep(40);

            for (int i = 1; i <= steps; i++)
            {
                int currX = x1 + ((x2 - x1) * i) / steps;
                int currY = y1 + ((y2 - y1) * i) / steps;
                SetCursorPos(currX, currY);
                Thread.Sleep(12);
            }

            Thread.Sleep(40);
            mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
            Thread.Sleep(50);
        }

        static void PressCtrlZ()
        {
            keybd_event(VK_CONTROL, 0, 0, 0);
            Thread.Sleep(30);
            keybd_event(VK_Z, 0, 0, 0);
            Thread.Sleep(30);
            keybd_event(VK_Z, 0, KEYEVENTF_KEYUP, 0);
            Thread.Sleep(30);
            keybd_event(VK_CONTROL, 0, KEYEVENTF_KEYUP, 0);
        }

        static bool RestoreAndFocusWindow(IntPtr hWnd)
        {
            if (hWnd == IntPtr.Zero) return false;

            ShowWindowAsync(hWnd, SW_RESTORE);
            ShowWindowAsync(hWnd, SW_SHOW);

            IntPtr fg = GetForegroundWindow();
            uint unused;
            uint fgThread = GetWindowThreadProcessId(fg, out unused);
            uint myThread = GetCurrentThreadId();

            if (fgThread != myThread && fgThread != 0)
            {
                AttachThreadInput(myThread, fgThread, true);
                BringWindowToTop(hWnd);
                SetForegroundWindow(hWnd);
                AttachThreadInput(myThread, fgThread, false);
            }
            else
            {
                BringWindowToTop(hWnd);
                SetForegroundWindow(hWnd);
            }
            return true;
        }

        static bool FocusProcess(string namePattern)
        {
            HashSet<uint> targetPids = new HashSet<uint>();
            foreach (var p in Process.GetProcesses())
            {
                try
                {
                    if (p.ProcessName.IndexOf(namePattern, StringComparison.OrdinalIgnoreCase) >= 0 ||
                        (!string.IsNullOrEmpty(p.MainWindowTitle) && p.MainWindowTitle.IndexOf(namePattern, StringComparison.OrdinalIgnoreCase) >= 0))
                    {
                        targetPids.Add((uint)p.Id);
                    }
                }
                catch { }
            }

            IntPtr bestHwnd = IntPtr.Zero;
            string bestTitle = "";

            EnumWindows((hWnd, lParam) =>
            {
                uint pid;
                GetWindowThreadProcessId(hWnd, out pid);
                StringBuilder sb = new StringBuilder(512);
                GetWindowText(hWnd, sb, 512);
                string title = sb.ToString();

                if (targetPids.Contains(pid) ||
                    title.IndexOf(namePattern, StringComparison.OrdinalIgnoreCase) >= 0 ||
                    title.IndexOf("Toro Trader", StringComparison.OrdinalIgnoreCase) >= 0 ||
                    title.IndexOf("ProfitChart", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    if (!string.IsNullOrEmpty(title) && title != "Program Manager")
                    {
                        bestHwnd = hWnd;
                        bestTitle = title;
                        return false; // achou janela principal com título
                    }
                    if (bestHwnd == IntPtr.Zero)
                    {
                        bestHwnd = hWnd;
                    }
                }
                return true;
            }, IntPtr.Zero);

            if (bestHwnd != IntPtr.Zero)
            {
                RestoreAndFocusWindow(bestHwnd);
                return true;
            }

            return false;
        }

        static void EnsureToroOpenAndFocused()
        {
            string toroPath = @"C:\Users\antho\AppData\Roaming\Nelogica\ToroTrader\profitchart.exe";

            // 1. Tenta focar e desminimizar via Win32 EnumWindows
            FocusProcess("profitchart");
            FocusProcess("Toro Trader");

            // 2. Clica no ícone do taskbar do Toro Trader (X=445, Y=700) para garantir desminimização imediata
            Click(445, 700, "click");
            Thread.Sleep(300);

            // 3. Dispara o launcher single-instance da Nelogica se necessário
            if (File.Exists(toroPath))
            {
                try { Process.Start(new ProcessStartInfo(toroPath) { UseShellExecute = true }); } catch { }
            }

            Thread.Sleep(250);
            FocusProcess("profitchart");

            // 4. Clica no centro do gráfico (X=600, Y=350) para transferir foco total do mouse e teclado
            Click(600, 350, "click");
            Thread.Sleep(150);
        }

        static bool CaptureScreenToFile(string outputPath)
        {
            try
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
                return true;
            }
            catch (Exception ex)
            {
                File.AppendAllText(@"D:\Desenvolvimento\Projetos\multiplex-ia\hug_automation_err.log", "Capture error: " + ex.ToString() + "\n");
                return false;
            }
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
                    Click(x, y, type);
                }
                else if (cmd == "drag" && args.Length >= 5)
                {
                    int x1 = int.Parse(args[1]);
                    int y1 = int.Parse(args[2]);
                    int x2 = int.Parse(args[3]);
                    int y2 = int.Parse(args[4]);
                    int steps = args.Length >= 6 ? int.Parse(args[5]) : 20;
                    Drag(x1, y1, x2, y2, steps);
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
                        FocusProcess(target);
                    }
                }
                else if (cmd == "toro_focus")
                {
                    EnsureToroOpenAndFocused();
                }
                else if (cmd == "open" && args.Length >= 2)
                {
                    string path = args[1];
                    if (File.Exists(path))
                    {
                        Process.Start(new ProcessStartInfo(path) { UseShellExecute = true });
                    }
                }
                else if (cmd == "toro_compra")
                {
                    // 1. Garante Toro Trader focado e em primeiro plano
                    EnsureToroOpenAndFocused();
                    Thread.Sleep(350);

                    // 2. Dispara Compra a Mercado (botão C Mercado em X=1092, Y=350)
                    int targetX = args.Length >= 3 ? int.Parse(args[1]) : 1092;
                    int targetY = args.Length >= 3 ? int.Parse(args[2]) : 350;
                    Click(targetX, targetY, "click");
                }
                else if (cmd == "toro_venda")
                {
                    // 1. Garante Toro Trader focado e em primeiro plano
                    EnsureToroOpenAndFocused();
                    Thread.Sleep(350);

                    // 2. Dispara Venda a Mercado (botão V Mercado em X=1172, Y=350)
                    int targetX = args.Length >= 3 ? int.Parse(args[1]) : 1172;
                    int targetY = args.Length >= 3 ? int.Parse(args[2]) : 350;
                    Click(targetX, targetY, "click");
                }
                else if (cmd == "toro_zerar")
                {
                    EnsureToroOpenAndFocused();
                    Thread.Sleep(350);

                    // Clica em Zerar (X=1132, Y=398)
                    Click(1132, 398, "click");
                    Thread.Sleep(100);
                    // Clica em Cancelar ordens + Zerar (X=1132, Y=425)
                    Click(1132, 425, "click");
                    Thread.Sleep(100);
                    // Atalho oficial Ctrl+Z
                    PressCtrlZ();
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
