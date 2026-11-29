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
        static extern bool IsWindowVisible(IntPtr hWnd);

        [DllImport("user32.dll")]
        static extern IntPtr GetMenu(IntPtr hWnd);

        [DllImport("user32.dll")]
        static extern int GetMenuItemCount(IntPtr hMenu);

        [DllImport("user32.dll")]
        static extern IntPtr GetSubMenu(IntPtr hMenu, int nPos);

        [DllImport("user32.dll")]
        static extern int GetMenuString(IntPtr hMenu, uint uIDItem, StringBuilder lpString, int nMaxCount, uint uFlag);

        [DllImport("user32.dll")]
        static extern uint GetMenuItemID(IntPtr hMenu, int nPos);

        [DllImport("user32.dll")]
        static extern bool PostMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);

        const uint WM_COMMAND = 0x0111;

        [DllImport("user32.dll")]
        static extern IntPtr GetForegroundWindow();

        [DllImport("user32.dll")]
        static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

        [DllImport("user32.dll")]
        static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

        [DllImport("user32.dll")]
        static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

        [StructLayout(LayoutKind.Sequential)]
        public struct RECT
        {
            public int Left;
            public int Top;
            public int Right;
            public int Bottom;
        }

        [DllImport("user32.dll")]
        static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);

        [DllImport("user32.dll", SetLastError = true)]
        static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

        [DllImport("user32.dll")]
        static extern bool EnumChildWindows(IntPtr hWndParent, EnumWindowsProc lpEnumFunc, IntPtr lParam);

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

        static void DumpChildren(IntPtr parent)
        {
            EnumChildWindows(parent, (hWnd, lParam) =>
            {
                StringBuilder sbText = new StringBuilder(256);
                GetWindowText(hWnd, sbText, 256);
                StringBuilder sbClass = new StringBuilder(256);
                GetClassName(hWnd, sbClass, 256);
                RECT r;
                GetWindowRect(hWnd, out r);
                if (IsWindowVisible(hWnd) && (r.Right - r.Left > 0))
                {
                    Console.WriteLine(hWnd + " | Class: " + sbClass + " | Text: " + sbText + " | Rect: (" + r.Left + "," + r.Top + ")-(" + r.Right + "," + r.Bottom + ")");
                }
                return true;
            }, IntPtr.Zero);
        }

        [DllImport("user32.dll")]
        static extern bool BringWindowToTop(IntPtr hWnd);

        [DllImport("user32.dll")]
        static extern void SwitchToThisWindow(IntPtr hWnd, bool fAltTab);

        [DllImport("user32.dll")]
        static extern bool AllowSetForegroundWindow(int dwProcessId);

        [DllImport("user32.dll")]
        static extern bool LockSetForegroundWindow(uint uLockCode);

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

        static void Attach()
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
            Attach();
            SetCursorPos(x, y);
            Thread.Sleep(60);

            if (type == "right_click")
            {
                mouse_event(MOUSEEVENTF_RIGHTDOWN, 0, 0, 0, 0);
                Thread.Sleep(120);
                mouse_event(MOUSEEVENTF_RIGHTUP, 0, 0, 0, 0);
            }
            else if (type == "double_click")
            {
                mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0);
                Thread.Sleep(60);
                mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
                Thread.Sleep(100);
                mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0);
                Thread.Sleep(60);
                mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
            }
            else
            {
                mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0);
                Thread.Sleep(80);
                mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
            }
        }

        static void Drag(int x1, int y1, int x2, int y2, int steps = 25)
        {
            Attach();
            SetCursorPos(x1, y1);
            Thread.Sleep(100);
            mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0);
            Thread.Sleep(180); // Garante que o ProfitChart reconheça o início do arrasto da ordem

            for (int i = 1; i <= steps; i++)
            {
                int currX = x1 + ((x2 - x1) * i) / steps;
                int currY = y1 + ((y2 - y1) * i) / steps;
                SetCursorPos(currX, currY);
                Thread.Sleep(15);
            }

            Thread.Sleep(180); // Garante a atualização da posição final antes de soltar
            mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
            Thread.Sleep(100);
        }

        static void PressShiftT()
        {
            keybd_event(0x10, 0, 0, 0); // VK_SHIFT
            Thread.Sleep(40);
            keybd_event(0x54, 0, 0, 0); // VK_T
            Thread.Sleep(40);
            keybd_event(0x54, 0, 2, 0); // VK_T UP
            Thread.Sleep(40);
            keybd_event(0x10, 0, 2, 0); // VK_SHIFT UP
        }

        static void PressAltKey(byte vk)
        {
            keybd_event(0x12, 0, 0, 0); // VK_MENU DOWN
            Thread.Sleep(60);
            keybd_event(vk, 0, 0, 0);
            Thread.Sleep(60);
            keybd_event(vk, 0, 2, 0);
            Thread.Sleep(40);
            keybd_event(0x12, 0, 2, 0); // VK_MENU UP
            Thread.Sleep(100);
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

            try
            {
                // 1. Desbloqueia trava de foco do Windows para processos em segundo plano
                AllowSetForegroundWindow(-1); // ASFW_ANY
                LockSetForegroundWindow(2);   // LSFW_UNLOCK

                // 2. Alt-Key Bypass: concede permissão imediata de primeiro plano
                keybd_event(0x12, 0, 0, 0); // VK_MENU DOWN
                keybd_event(0x12, 0, 2, 0); // VK_MENU UP
            }
            catch { }

            ShowWindow(hWnd, SW_RESTORE);
            ShowWindow(hWnd, SW_SHOW);

            IntPtr fg = GetForegroundWindow();
            uint unused1, unused2;
            uint fgThread = GetWindowThreadProcessId(fg, out unused1);
            uint targetThread = GetWindowThreadProcessId(hWnd, out unused2);
            uint myThread = GetCurrentThreadId();

            if (fgThread != 0 && fgThread != myThread)
            {
                AttachThreadInput(myThread, fgThread, true);
            }
            if (targetThread != 0 && targetThread != myThread)
            {
                AttachThreadInput(myThread, targetThread, true);
            }

            BringWindowToTop(hWnd);
            SetForegroundWindow(hWnd);
            SwitchToThisWindow(hWnd, true);

            if (fgThread != 0 && fgThread != myThread)
            {
                AttachThreadInput(myThread, fgThread, false);
            }
            if (targetThread != 0 && targetThread != myThread)
            {
                AttachThreadInput(myThread, targetThread, false);
            }

            Thread.Sleep(100);
            return true;
        }

        static bool FocusProcess(string namePattern)
        {
            Attach();
            IntPtr bestHwnd = IntPtr.Zero;

            // Prioridade 1: Buscar janela pelo ProcessName == "profitchart" (NUNCA foca IDE ou Chrome)
            EnumWindows((hWnd, lParam) =>
            {
                try
                {
                    uint pid;
                    GetWindowThreadProcessId(hWnd, out pid);
                    if (pid != 0)
                    {
                        Process p = Process.GetProcessById((int)pid);
                        if (p.ProcessName.IndexOf("profitchart", StringComparison.OrdinalIgnoreCase) >= 0)
                        {
                            RECT r;
                            GetWindowRect(hWnd, out r);
                            int w = r.Right - r.Left;
                            int h = r.Bottom - r.Top;
                            if (w > 500 && h > 300)
                            {
                                bestHwnd = hWnd;
                                return false;
                            }
                        }
                    }
                }
                catch { }
                return true;
            }, IntPtr.Zero);

            if (bestHwnd != IntPtr.Zero)
            {
                return RestoreAndFocusWindow(bestHwnd);
            }

            // Prioridade 2: Fallback por título excluindo Antigravity IDE e navegadores
            EnumWindows((hWnd, lParam) =>
            {
                StringBuilder sb = new StringBuilder(512);
                GetWindowText(hWnd, sb, 512);
                string title = sb.ToString().Trim();

                if (title.Length > 0 &&
                    title.IndexOf("Antigravity", StringComparison.OrdinalIgnoreCase) < 0 &&
                    title.IndexOf("Code", StringComparison.OrdinalIgnoreCase) < 0 &&
                    title.IndexOf("Chrome", StringComparison.OrdinalIgnoreCase) < 0)
                {
                    if (title.IndexOf("Toro Trader", StringComparison.OrdinalIgnoreCase) >= 0 ||
                        title.IndexOf("ProfitChart", StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        bestHwnd = hWnd;
                        return false;
                    }
                }
                return true;
            }, IntPtr.Zero);

            if (bestHwnd != IntPtr.Zero)
            {
                return RestoreAndFocusWindow(bestHwnd);
            }

            return false;
        }

        static void EnsureToroOpenAndFocused()
        {
            Attach();

            bool focused = FocusProcess("profitchart");
            if (!focused)
            {
                focused = FocusProcess("Toro Trader");
            }

            if (focused)
            {
                Thread.Sleep(200);
                return;
            }

            string toroPath = @"C:\Users\antho\AppData\Roaming\Nelogica\ToroTrader\profitchart.exe";
            if (File.Exists(toroPath))
            {
                try { Process.Start(new ProcessStartInfo(toroPath) { UseShellExecute = true }); } catch { }
                Thread.Sleep(600);
                FocusProcess("profitchart");
            }
        }

        static bool CaptureScreenToFile(string outputPath, int x = 0, int y = 0, int w = 0, int h = 0)
        {
            try
            {
                Attach();
                Rectangle bounds = Screen.PrimaryScreen.Bounds;
                if (w <= 0 || h <= 0)
                {
                    w = bounds.Width;
                    h = bounds.Height;
                }
                using (Bitmap bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb))
                {
                    using (Graphics g = Graphics.FromImage(bmp))
                    {
                        g.CopyFromScreen(x, y, 0, 0, new Size(w, h), CopyPixelOperation.SourceCopy);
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

        static bool FindChartTradingPanelRect(out RECT panelRect)
        {
            panelRect = new RECT();
            IntPtr found = IntPtr.Zero;
            RECT rOut = new RECT();

            IntPtr toroHwnd = IntPtr.Zero;
            EnumWindows((hWnd, lParam) =>
            {
                try
                {
                    uint pid;
                    GetWindowThreadProcessId(hWnd, out pid);
                    if (pid != 0)
                    {
                        Process p = Process.GetProcessById((int)pid);
                        if (p.ProcessName.IndexOf("profitchart", StringComparison.OrdinalIgnoreCase) >= 0)
                        {
                            RECT r;
                            GetWindowRect(hWnd, out r);
                            if (r.Right - r.Left > 500 && r.Bottom - r.Top > 300)
                            {
                                toroHwnd = hWnd;
                                return false;
                            }
                        }
                    }
                }
                catch { }
                return true;
            }, IntPtr.Zero);

            if (toroHwnd != IntPtr.Zero)
            {
                EnumChildWindows(toroHwnd, (child, lParam) =>
                {
                    StringBuilder sbClass = new StringBuilder(256);
                    GetClassName(child, sbClass, 256);
                    if (sbClass.ToString().IndexOf("TChartTradingPanel", StringComparison.OrdinalIgnoreCase) >= 0 && IsWindowVisible(child))
                    {
                        GetWindowRect(child, out rOut);
                        found = child;
                        return false;
                    }
                    return true;
                }, IntPtr.Zero);
            }

            if (found != IntPtr.Zero && (rOut.Right - rOut.Left) > 50)
            {
                panelRect = rOut;
                return true;
            }
            return false;
        }

        static void ChartTradingOrder(bool isBuy, int targetY = 0)
        {
            EnsureToroOpenAndFocused();
            Thread.Sleep(200);

            byte modifier = isBuy ? (byte)0x10 : (byte)0x11; // Shift para compra, Ctrl para venda
            keybd_event(modifier, 0, 0, 0);
            Thread.Sleep(100);

            int x = 650;
            int y = targetY > 0 ? targetY : (isBuy ? 330 : 450);

            SetCursorPos(x, y);
            Thread.Sleep(80);

            mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0);
            Thread.Sleep(100);
            mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
            Thread.Sleep(80);

            keybd_event(modifier, 0, 2, 0); // modifier UP
            Thread.Sleep(100);
        }

        static void DumpMenus()
        {
            EnsureToroOpenAndFocused();
            IntPtr hWnd = (IntPtr)132592;
            IntPtr hMenu = GetMenu(hWnd);
            if (hMenu == IntPtr.Zero)
            {
                Console.WriteLine("Nenhum menu padrão HMENU detectado.");
                return;
            }
            int count = GetMenuItemCount(hMenu);
            for (int i = 0; i < count; i++)
            {
                StringBuilder sb = new StringBuilder(256);
                GetMenuString(hMenu, (uint)i, sb, 256, 0x0400);
                Console.WriteLine("Menu [" + i + "]: " + sb.ToString());
                IntPtr hSub = GetSubMenu(hMenu, i);
                if (hSub != IntPtr.Zero)
                {
                    int subCount = GetMenuItemCount(hSub);
                    for (int j = 0; j < subCount; j++)
                    {
                        StringBuilder sbSub = new StringBuilder(256);
                        GetMenuString(hSub, (uint)j, sbSub, 256, 0x0400);
                        uint id = GetMenuItemID(hSub, j);
                        Console.WriteLine("   -> ID: " + id + " | " + sbSub.ToString());
                    }
                }
            }
        }

        static void Main(string[] args)
        {
            Attach();

            if (args.Length == 0) return;

            string cmd = args[0].ToLowerInvariant();

            try
            {
                if (cmd == "list_windows")
                {
                    Attach();
                    EnumWindows((hWnd, lParam) =>
                    {
                        StringBuilder sb = new StringBuilder(512);
                        GetWindowText(hWnd, sb, 512);
                        string title = sb.ToString().Trim();
                        if (title.Length > 0 && IsWindowVisible(hWnd))
                        {
                            RECT r;
                            GetWindowRect(hWnd, out r);
                            Console.WriteLine(hWnd + " | " + title + " | Rect: (" + r.Left + "," + r.Top + ")-(" + r.Right + "," + r.Bottom + ") " + (r.Right-r.Left) + "x" + (r.Bottom-r.Top));
                        }
                        return true;
                    }, IntPtr.Zero);
                    return;
                }
                else if (cmd == "screenshot" && args.Length >= 2)
                {
                    string outPath = args[1];
                    int sx = args.Length >= 6 ? int.Parse(args[2]) : 0;
                    int sy = args.Length >= 6 ? int.Parse(args[3]) : 0;
                    int sw = args.Length >= 6 ? int.Parse(args[4]) : 0;
                    int sh = args.Length >= 6 ? int.Parse(args[5]) : 0;
                    bool ok = CaptureScreenToFile(outPath, sx, sy, sw, sh);
                    Environment.Exit(ok ? 0 : 1);
                }
                else if (cmd == "dump_children")
                {
                    IntPtr h = args.Length >= 2 ? new IntPtr(long.Parse(args[1])) : new IntPtr(132592);
                    DumpChildren(h);
                }
                else if (cmd == "click" && args.Length >= 3)
                {
                    EnsureToroOpenAndFocused();
                    int x = int.Parse(args[1]);
                    int y = int.Parse(args[2]);
                    string type = args.Length >= 4 ? args[3] : "click";
                    Click(x, y, type);
                }
                else if (cmd == "drag" && args.Length >= 5)
                {
                    EnsureToroOpenAndFocused();
                    Thread.Sleep(200);

                    int x1 = int.Parse(args[1]);
                    int y1 = int.Parse(args[2]);
                    int x2 = int.Parse(args[3]);
                    int y2 = int.Parse(args[4]);
                    int steps = args.Length >= 6 ? int.Parse(args[5]) : 25;
                    Drag(x1, y1, x2, y2, steps);
                }
                else if (cmd == "toro_mover_stop_gain")
                {
                    EnsureToroOpenAndFocused();
                    Thread.Sleep(250);

                    int x1 = args.Length >= 5 ? int.Parse(args[1]) : 810;
                    int y1 = args.Length >= 5 ? int.Parse(args[2]) : 485;
                    int x2 = args.Length >= 5 ? int.Parse(args[3]) : 810;
                    int y2 = args.Length >= 5 ? int.Parse(args[4]) : 650;

                    Drag(x1, y1, x2, y2, 30);
                }
                else if (cmd == "toro_mover_stop_loss")
                {
                    EnsureToroOpenAndFocused();
                    Thread.Sleep(250);

                    int x1 = args.Length >= 5 ? int.Parse(args[1]) : 810;
                    int y1 = args.Length >= 5 ? int.Parse(args[2]) : 335;
                    int x2 = args.Length >= 5 ? int.Parse(args[3]) : 810;
                    int y2 = args.Length >= 5 ? int.Parse(args[4]) : 410; // breakeven

                    Drag(x1, y1, x2, y2, 30);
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
                else if (cmd == "toro_toggle_chart_trading")
                {
                    EnsureToroOpenAndFocused();
                    Thread.Sleep(200);
                    PressShiftT();
                }
                else if (cmd == "toro_focus")
                {
                    EnsureToroOpenAndFocused();
                }
                else if (cmd == "toro_menus")
                {
                    DumpMenus();
                }
                else if (cmd == "toro_compra")
                {
                    EnsureToroOpenAndFocused();
                    Thread.Sleep(200);

                    RECT panelRect;
                    int targetX = 1149;
                    int targetY = 516;
                    IntPtr hPanel = IntPtr.Zero;

                    if (args.Length >= 3)
                    {
                        targetX = int.Parse(args[1]);
                        targetY = int.Parse(args[2]);
                    }
                    else if (FindChartTradingPanelRect(out panelRect))
                    {
                        targetX = panelRect.Left + (int)((panelRect.Right - panelRect.Left) * 0.28);
                        targetY = panelRect.Top + (int)((panelRect.Bottom - panelRect.Top) * 0.35);
                    }

                    Console.WriteLine("DISPARANDO COMPRA A MERCADO em (" + targetX + ", " + targetY + ")...");
                    Click(targetX, targetY, "click");
                }
                else if (cmd == "toro_venda")
                {
                    EnsureToroOpenAndFocused();
                    Thread.Sleep(200);

                    RECT panelRect;
                    int targetX = 1233;
                    int targetY = 516;

                    if (args.Length >= 3)
                    {
                        targetX = int.Parse(args[1]);
                        targetY = int.Parse(args[2]);
                    }
                    else if (FindChartTradingPanelRect(out panelRect))
                    {
                        targetX = panelRect.Left + (int)((panelRect.Right - panelRect.Left) * 0.72);
                        targetY = panelRect.Top + (int)((panelRect.Bottom - panelRect.Top) * 0.35);
                    }

                    Console.WriteLine("DISPARANDO VENDA A MERCADO em (" + targetX + ", " + targetY + ")...");
                    Click(targetX, targetY, "click");
                }
                else if (cmd == "toro_zerar")
                {
                    EnsureToroOpenAndFocused();
                    Thread.Sleep(200);

                    RECT panelRect;
                    int targetX, targetY;
                    if (FindChartTradingPanelRect(out panelRect))
                    {
                        targetX = panelRect.Left + (int)((panelRect.Right - panelRect.Left) * 0.50);
                        targetY = panelRect.Top + (int)((panelRect.Bottom - panelRect.Top) * 0.85);
                    }
                    else
                    {
                        targetX = 1190;
                        targetY = 580;
                    }
                    Console.WriteLine("Clicking Zerar at (" + targetX + "," + targetY + ")");
                    Click(targetX, targetY, "click");
                    Thread.Sleep(100);
                    PressCtrlZ();
                }
                else if (cmd == "alt_key" && args.Length >= 2)
                {
                    EnsureToroOpenAndFocused();
                    int vk = int.Parse(args[1]);
                    PressAltKey((byte)vk);
                }
                else if (cmd == "show_window" && args.Length >= 3)
                {
                    IntPtr h = new IntPtr(long.Parse(args[1]));
                    int cmdShow = int.Parse(args[2]);
                    ShowWindow(h, cmdShow);
                }
                else if (cmd == "hide_window" && args.Length >= 2)
                {
                    IntPtr h = new IntPtr(long.Parse(args[1]));
                    ShowWindow(h, 0); // SW_HIDE
                }
                else if (cmd == "move_window" && args.Length >= 6)
                {
                    IntPtr h = new IntPtr(long.Parse(args[1]));
                    int x = int.Parse(args[2]);
                    int y = int.Parse(args[3]);
                    int w = int.Parse(args[4]);
                    int h_dim = int.Parse(args[5]);
                    SetWindowPos(h, IntPtr.Zero, x, y, w, h_dim, 0x0040);
                }
                else if (cmd == "key" && args.Length >= 2)
                {
                    EnsureToroOpenAndFocused();
                    int vk = int.Parse(args[1]);
                    keybd_event((byte)vk, 0, 0, 0);
                    Thread.Sleep(50);
                    keybd_event((byte)vk, 0, KEYEVENTF_KEYUP, 0);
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
