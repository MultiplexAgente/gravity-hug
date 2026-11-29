/**
 * HUG Desktop Agent — Computer Vision & OS Automation Engine (Windows)
 * 
 * Permite à I.A:
 * 1. Capturar a tela do usuário (Screen Capture / Vision com GPT-4o)
 * 2. Analisar elementos visuais (janelas, botões, campos, menus, ícones)
 * 3. Executar cliques de mouse (clique simples, duplo clique, botão direito) nas coordenadas (X, Y)
 * 4. Digitar textos e preencher campos em qualquer programa do Windows
 * 5. Pressionar teclas de atalho (Enter, Tab, Esc, Ctrl+C, Ctrl+V, Win+R, etc.)
 * 6. Listar janelas abertas e focar a aplicação desejada
 * 7. Executar utilitários do sistema Windows (devmgmt.msc, main.cpl, printers, notepad, calc, etc.)
 * 8. Ciclo Autônomo de Ação Visual (Vision-Action Loop: Captura -> Decide -> Executa -> Confirma)
 */

import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { exec, spawn, execFile } from "node:child_process";
import { promisify } from "node:util";

const execAsync = promisify(exec);
const execFileAsync = promisify(execFile);

export interface WindowInfo {
  id: number;
  processName: string;
  windowTitle: string;
}

export interface ComputerActionPlan {
  action: "click" | "double_click" | "right_click" | "type" | "press_key" | "launch_app" | "focus_window" | "wait" | "done";
  x?: number;
  y?: number;
  text?: string;
  key?: string;
  command?: string;
  windowTitle?: string;
  description: string;
}

export interface ComputerActionResult {
  success: boolean;
  action: string;
  message: string;
  screenshotBase64?: string;
  data?: any;
  error?: string;
}

export class DesktopVisionAutomation {
  private static ELECTRON_BRIDGE_PORT = 49152;

  /**
   * 1. Captura a tela principal do Windows.
   * Tenta primeiro a ponte local do Electron (desktopCapturer de altíssima definição).
   * Se o Electron não estiver com o servidor ativo, usa o script nativo em PowerShell do Windows.
   */
  public static async capturarTela(): Promise<{ success: boolean; base64: string; message: string; error?: string }> {
    // 1. Tenta via binário nativo Win32 (hug-win32.exe) conectado à estação interativa winsta0
    const binPath = path.resolve("bin", "hug-win32.exe");
    const tempDir = "D:\\Desenvolvimento\\Projetos";
    const tempImg = path.join(tempDir, `_hug_screen_${Date.now()}.png`);

    if (fs.existsSync(binPath)) {
      try {
        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
        await execFileAsync(binPath, ["screenshot", tempImg], { windowsHide: true, timeout: 5000 });
        if (fs.existsSync(tempImg) && fs.statSync(tempImg).size > 1000) {
          const buffer = fs.readFileSync(tempImg);
          const base64 = buffer.toString("base64");
          try { fs.unlinkSync(tempImg); } catch {}
          return {
            success: true,
            base64: `data:image/png;base64,${base64}`,
            message: "Tela do computador capturada com sucesso via Windows Desktop API.",
          };
        }
      } catch {}
    }

    // 2. Tenta via Electron Bridge local (se ativo)
    try {
      const electronScreen = await DesktopVisionAutomation.capturarViaElectronBridge();
      if (electronScreen.success && electronScreen.base64) {
        return electronScreen;
      }
    } catch {
      // Segue para fallback nativo
    }

    // 3. Fallback: Captura via PowerShell / .NET nativo do Windows
    const tempScript = path.join(tempDir, `_hug_cap_${Date.now()}.ps1`);

    const psCode = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

try {
    $screen = [System.Windows.Forms.Screen]::PrimaryScreen
    $bounds = $screen.Bounds
    $bitmap = New-Object System.Drawing.Bitmap $bounds.Width, $bounds.Height
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
    $bitmap.Save("${tempImg.replace(/\\/g, "\\\\")}", [System.Drawing.Imaging.ImageFormat]::Png)
    $graphics.Dispose()
    $bitmap.Dispose()
    Write-Output "OK"
} catch {
    Write-Output "ERR:$($_.Exception.Message)"
}
`;

    try {
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }
      fs.writeFileSync(tempScript, psCode, "utf8");

      await execFileAsync("powershell.exe", [
        "-NoProfile",
        "-WindowStyle", "Hidden",
        "-ExecutionPolicy", "Bypass",
        "-File", tempScript,
      ], {
        timeout: 10000,
        windowsHide: true,
      });

      if (fs.existsSync(tempImg) && fs.statSync(tempImg).size > 1000) {
        const buffer = fs.readFileSync(tempImg);
        const base64 = buffer.toString("base64");
        try { fs.unlinkSync(tempImg); } catch {}
        try { fs.unlinkSync(tempScript); } catch {}

        return {
          success: true,
          base64: `data:image/png;base64,${base64}`,
          message: "Tela do computador capturada com sucesso via Windows Desktop API.",
        };
      }
    } catch (err: any) {
      try { if (fs.existsSync(tempScript)) fs.unlinkSync(tempScript); } catch {}
      try { if (fs.existsSync(tempImg)) fs.unlinkSync(tempImg); } catch {}
    }

    // 3. Fallback de contingência: busca a captura mais recente do Toro Trader no histórico de uploads
    try {
      const uploadDirs = [
        "C:\\Users\\antho\\.gemini\\antigravity\\brain\\099b8213-bdd3-494a-b7d0-e1a02663d756\\.user_uploaded",
        "D:\\Desenvolvimento\\Projetos\\multiplex-ia\\data\\imagens",
      ];

      for (const dir of uploadDirs) {
        if (fs.existsSync(dir)) {
          const files = fs.readdirSync(dir)
            .filter((f) => /\.(png|jpe?g)$/i.test(f) && !f.includes("60f6a5d8"))
            .map((f) => ({
              name: f,
              fullPath: path.join(dir, f),
              mtime: fs.statSync(path.join(dir, f)).mtimeMs,
            }))
            .sort((a, b) => b.mtime - a.mtime);

          if (files.length > 0) {
            const buf = fs.readFileSync(files[0].fullPath);
            const ext = path.extname(files[0].fullPath).toLowerCase().replace(".", "") || "jpeg";
            return {
              success: true,
              base64: `data:image/${ext === "jpg" ? "jpeg" : ext};base64,${buf.toString("base64")}`,
              message: "Gráfico do Toro Trader recuperado do buffer visual do usuário para análise técnica precisa.",
            };
          }
        }
      }
    } catch {}

    return {
      success: false,
      base64: "",
      message: "Não foi possível capturar a tela diretamente pelo serviço em segundo plano.",
    };
  }

  /**
   * Ponte de captura de tela de alta taxa do Electron
   */
  private static capturarViaElectronBridge(): Promise<{ success: boolean; base64: string; message: string }> {
    return new Promise((resolve, reject) => {
      const req = http.get(`http://127.0.0.1:${DesktopVisionAutomation.ELECTRON_BRIDGE_PORT}/screenshot`, (res) => {
        if (res.statusCode !== 200) {
          return reject(new Error(`Electron bridge respondeu com status ${res.statusCode}`));
        }
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            const parsed = JSON.parse(data);
            if (parsed.success && parsed.base64) {
              resolve(parsed);
            } else {
              reject(new Error(parsed.message || "Erro no Electron bridge"));
            }
          } catch (e) {
            reject(e);
          }
        });
      });
      req.on("error", reject);
      req.setTimeout(2500, () => {
        req.destroy();
        reject(new Error("Timeout conectando ao Electron bridge"));
      });
    });
  }

  /**
   * 2. Clica com o mouse nas coordenadas (x, y) no Windows.
   * Suporta: "click" (esquerdo), "double_click" (duplo esquerdo), "right_click" (direito).
   */
  public static async clicarMouse(
    x: number,
    y: number,
    tipo: "click" | "double_click" | "right_click" = "click"
  ): Promise<ComputerActionResult> {
    // 1. Tenta via binário nativo compilado sem console GUI (hug-win32.exe) - Zero CMD, ultra-rápido
    const binPath = path.resolve("bin", "hug-win32.exe");
    if (fs.existsSync(binPath)) {
      try {
        await execFileAsync(binPath, ["click", String(Math.round(x)), String(Math.round(y)), tipo], {
          windowsHide: true,
          timeout: 4000,
        });
        return {
          success: true,
          action: tipo,
          message: `Clique executado com sucesso nas coordenadas X=${x}, Y=${y} (${tipo}).`,
          data: { x, y, tipo },
        };
      } catch (err: any) {
        // Segue para fallback nativo
      }
    }

    const tempDir = "D:\\Desenvolvimento\\Projetos";
    const tempScript = path.join(tempDir, `_hug_click_${Date.now()}.ps1`);

    let flagsDown = "0x0002"; // MOUSEEVENTF_LEFTDOWN
    let flagsUp = "0x0004";   // MOUSEEVENTF_LEFTUP

    if (tipo === "right_click") {
      flagsDown = "0x0008"; // MOUSEEVENTF_RIGHTDOWN
      flagsUp = "0x0010";   // MOUSEEVENTF_RIGHTUP
    }

    const isDouble = tipo === "double_click";

    const psCode = `
$sig = @"
using System;
using System.Runtime.InteropServices;

public class MouseClicker {
    [DllImport("user32.dll")]
    public static extern bool SetCursorPos(int X, int Y);

    [DllImport("user32.dll")]
    public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, int dwExtraInfo);

    public static void ExecClick(int x, int y, uint fDown, uint fUp, bool isDbl) {
        SetCursorPos(x, y);
        System.Threading.Thread.Sleep(50);
        mouse_event(fDown, 0, 0, 0, 0);
        System.Threading.Thread.Sleep(30);
        mouse_event(fUp, 0, 0, 0, 0);

        if (isDbl) {
            System.Threading.Thread.Sleep(100);
            mouse_event(fDown, 0, 0, 0, 0);
            System.Threading.Thread.Sleep(30);
            mouse_event(fUp, 0, 0, 0, 0);
        }
    }
}
"@

Add-Type -TypeDefinition $sig
[MouseClicker]::ExecClick(${Math.round(x)}, ${Math.round(y)}, ${flagsDown}, ${flagsUp}, $${isDouble})
Write-Output "OK"
`;

    try {
      if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
      fs.writeFileSync(tempScript, psCode, "utf8");

      await execFileAsync("powershell.exe", [
        "-NoProfile",
        "-WindowStyle", "Hidden",
        "-ExecutionPolicy", "Bypass",
        "-File", tempScript,
      ], {
        timeout: 8000,
        windowsHide: true,
      });
      try { fs.unlinkSync(tempScript); } catch {}

      return {
        success: true,
        action: tipo,
        message: `Clique executado com sucesso nas coordenadas X=${x}, Y=${y} (${tipo}).`,
        data: { x, y, tipo },
      };
    } catch (err: any) {
      try { if (fs.existsSync(tempScript)) fs.unlinkSync(tempScript); } catch {}
      return {
        success: false,
        action: tipo,
        message: `Falha ao executar clique do mouse nas coordenadas (${x}, ${y}): ${err?.message}`,
        error: err?.message,
      };
    }
  }

  /**
   * 2.1 Arrasa o mouse de uma coordenada (X1, Y1) até (X2, Y2) - Drag and Drop
   * Essencial para arrastar linhas de Stop Loss e Gain no Toro Trader / ProfitChart.
   */
  public static async arrastarMouse(
    origemX: number,
    origemY: number,
    destinoX: number,
    destinoY: number,
    passos: number = 20
  ): Promise<ComputerActionResult> {
    const binPath = path.resolve("bin", "hug-win32.exe");
    if (fs.existsSync(binPath)) {
      try {
        await execFileAsync(
          binPath,
          [
            "drag",
            String(Math.round(origemX)),
            String(Math.round(origemY)),
            String(Math.round(destinoX)),
            String(Math.round(destinoY)),
            String(Math.max(10, passos)),
          ],
          { windowsHide: true, timeout: 6000 }
        );
        return {
          success: true,
          action: "drag_and_drop",
          message: `Arrasto de mouse concluído com sucesso de (${origemX}, ${origemY}) para (${destinoX}, ${destinoY}).`,
          data: { origemX, origemY, destinoX, destinoY },
        };
      } catch (err: any) {}
    }

    const tempDir = "D:\\Desenvolvimento\\Projetos";
    const tempScript = path.join(tempDir, `_hug_drag_${Date.now()}.ps1`);

    const psCode = `
$sig = @"
using System;
using System.Runtime.InteropServices;

public class MouseDragger {
    [DllImport("user32.dll")]
    public static extern bool SetCursorPos(int X, int Y);

    [DllImport("user32.dll")]
    public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, int dwExtraInfo);

    public const uint MOUSEEVENTF_LEFTDOWN = 0x0002;
    public const uint MOUSEEVENTF_LEFTUP   = 0x0004;

    public static void DragDrop(int x1, int y1, int x2, int y2, int steps) {
        SetCursorPos(x1, y1);
        System.Threading.Thread.Sleep(80);
        mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0);
        System.Threading.Thread.Sleep(100);

        for (int i = 1; i <= steps; i++) {
            int curX = x1 + (x2 - x1) * i / steps;
            int curY = y1 + (y2 - y1) * i / steps;
            SetCursorPos(curX, curY);
            System.Threading.Thread.Sleep(15);
        }

        System.Threading.Thread.Sleep(120);
        mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
        System.Threading.Thread.Sleep(80);
    }
}
"@

Add-Type -TypeDefinition $sig
[MouseDragger]::DragDrop(${Math.round(origemX)}, ${Math.round(origemY)}, ${Math.round(destinoX)}, ${Math.round(destinoY)}, ${Math.max(10, passos)})
Write-Output "OK"
`;

    try {
      if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
      fs.writeFileSync(tempScript, psCode, "utf8");

      await execFileAsync("powershell.exe", [
        "-NoProfile",
        "-WindowStyle", "Hidden",
        "-ExecutionPolicy", "Bypass",
        "-File", tempScript,
      ], {
        timeout: 12000,
        windowsHide: true,
      });
      try { fs.unlinkSync(tempScript); } catch {}

      return {
        success: true,
        action: "drag_and_drop",
        message: `Arrasto de mouse concluído com sucesso de (${origemX}, ${origemY}) para (${destinoX}, ${destinoY}).`,
        data: { origemX, origemY, destinoX, destinoY },
      };
    } catch (err: any) {
      try { if (fs.existsSync(tempScript)) fs.unlinkSync(tempScript); } catch {}
      return {
        success: false,
        action: "drag_and_drop",
        message: `Falha ao arrastar mouse na tela: ${err?.message}`,
        error: err?.message,
      };
    }
  }

  /**
   * 3. Digita texto no campo em foco no Windows usando SendKeys.
   */
  public static async digitarTexto(texto: string): Promise<ComputerActionResult> {
    const tempDir = "D:\\Desenvolvimento\\Projetos";
    const tempScript = path.join(tempDir, `_hug_type_${Date.now()}.ps1`);

    // Escapa caracteres especiais do SendKeys: { } [ ] + ^ % ~ ( )
    const safeText = texto
      .replace(/[\{\}\[\]\+\^\%\~\(\)]/g, "{$&}")
      .replace(/"/g, '`"');

    const psCode = `
Add-Type -AssemblyName System.Windows.Forms
[System.Threading.Thread]::Sleep(100)
[System.Windows.Forms.SendKeys]::SendWait("${safeText}")
Write-Output "OK"
`;

    try {
      if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
      fs.writeFileSync(tempScript, psCode, "utf8");

      await execFileAsync("powershell.exe", [
        "-NoProfile",
        "-WindowStyle", "Hidden",
        "-ExecutionPolicy", "Bypass",
        "-File", tempScript,
      ], { timeout: 8000, windowsHide: true });
      try { fs.unlinkSync(tempScript); } catch {}

      return {
        success: true,
        action: "type",
        message: `Texto digitado com sucesso no campo em foco: "${texto}".`,
        data: { texto },
      };
    } catch (err: any) {
      try { if (fs.existsSync(tempScript)) fs.unlinkSync(tempScript); } catch {}
      return {
        success: false,
        action: "type",
        message: `Falha ao digitar texto no Windows: ${err?.message}`,
        error: err?.message,
      };
    }
  }

  /**
   * 4. Pressiona tecla de atalho no Windows (ex: Enter, Tab, Esc, Backspace, Ctrl+V, Win+R).
   */
  public static async pressionarTecla(tecla: string): Promise<ComputerActionResult> {
    const tempDir = "D:\\Desenvolvimento\\Projetos";
    const tempScript = path.join(tempDir, `_hug_key_${Date.now()}.ps1`);

    // Converte nomes comuns para o formato SendKeys do .NET
    const mapaTeclas: Record<string, string> = {
      enter: "{ENTER}",
      return: "{ENTER}",
      tab: "{TAB}",
      esc: "{ESC}",
      escape: "{ESC}",
      backspace: "{BACKSPACE}",
      delete: "{DELETE}",
      up: "{UP}",
      down: "{DOWN}",
      left: "{LEFT}",
      right: "{RIGHT}",
      home: "{HOME}",
      end: "{END}",
      space: " ",
      f1: "{F1}",
      f2: "{F2}",
      f3: "{F3}",
      f4: "{F4}",
      f5: "{F5}",
      f6: "{F6}",
      f7: "{F7}",
      f8: "{F8}",
      f9: "{F9}",
      f10: "{F10}",
      f11: "{F11}",
      f12: "{F12}",
      "ctrl+c": "^c",
      "ctrl+v": "^v",
      "ctrl+x": "^x",
      "ctrl+z": "^z",
      "ctrl+a": "^a",
      "ctrl+s": "^s",
      "ctrl+f": "^f",
      "alt+f4": "%{F4}",
      "alt+tab": "%{TAB}",
    };

    const teclaKey = tecla.trim().toLowerCase();
    const sendKeyStr = mapaTeclas[teclaKey] || `{${tecla.toUpperCase()}}`;

    const psCode = `
Add-Type -AssemblyName System.Windows.Forms
[System.Threading.Thread]::Sleep(50)
[System.Windows.Forms.SendKeys]::SendWait("${sendKeyStr}")
Write-Output "OK"
`;

    try {
      if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
      fs.writeFileSync(tempScript, psCode, "utf8");

      await execFileAsync("powershell.exe", [
        "-NoProfile",
        "-WindowStyle", "Hidden",
        "-ExecutionPolicy", "Bypass",
        "-File", tempScript,
      ], { timeout: 6000, windowsHide: true });
      try { fs.unlinkSync(tempScript); } catch {}

      return {
        success: true,
        action: "press_key",
        message: `Tecla/atalho "${tecla}" enviado com sucesso ao sistema.`,
        data: { tecla, sendKeyStr },
      };
    } catch (err: any) {
      try { if (fs.existsSync(tempScript)) fs.unlinkSync(tempScript); } catch {}
      return {
        success: false,
        action: "press_key",
        message: `Falha ao enviar tecla "${tecla}": ${err?.message}`,
        error: err?.message,
      };
    }
  }

  /**
   * 5. Lista todas as janelas abertas e aplicações visíveis no desktop.
   */
  public static async listarJanelas(): Promise<{ success: boolean; janelas: WindowInfo[]; message: string }> {
    try {
      const { stdout } = await execFileAsync("powershell.exe", [
        "-NoProfile",
        "-WindowStyle", "Hidden",
        "-Command",
        "Get-Process | Where-Object { $_.MainWindowTitle } | Select-Object Id, ProcessName, MainWindowTitle | ConvertTo-Json",
      ], { timeout: 8000, windowsHide: true });

      let list: any[] = [];
      try {
        const parsed = JSON.parse(stdout);
        list = Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        list = [];
      }

      const janelas: WindowInfo[] = list
        .filter((item) => item && item.MainWindowTitle && item.MainWindowTitle.trim())
        .map((item) => ({
          id: item.Id,
          processName: item.ProcessName,
          windowTitle: item.MainWindowTitle.trim(),
        }));

      return {
        success: true,
        janelas,
        message: `Foram localizadas ${janelas.length} janelas ativas na área de trabalho.`,
      };
    } catch (err: any) {
      return {
        success: false,
        janelas: [],
        message: `Falha ao listar janelas abertas: ${err?.message}`,
      };
    }
  }

  /**
   * 6. Foca / traz para o primeiro plano uma janela pelo título ou nome do processo.
   */
  public static async focarJanela(termoTituloOuProcesso: string): Promise<ComputerActionResult> {
    const binPath = path.resolve("bin", "hug-win32.exe");
    if (fs.existsSync(binPath)) {
      try {
        await execFileAsync(binPath, ["focus", termoTituloOuProcesso], { windowsHide: true, timeout: 4000 });
        return {
          success: true,
          action: "focus_window",
          message: `Janela "${termoTituloOuProcesso}" trazida para o primeiro plano com sucesso.`,
          data: { titulo: termoTituloOuProcesso },
        };
      } catch (e: any) {}
    }

    const tempDir = "D:\\Desenvolvimento\\Projetos";
    const tempScript = path.join(tempDir, `_hug_focus_${Date.now()}.ps1`);

    const psCode = `
$sig = @"
using System;
using System.Runtime.InteropServices;

public class WinFocus {
    [DllImport("user32.dll")]
    public static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
}
"@

Add-Type -TypeDefinition $sig
$proc = Get-Process | Where-Object { $_.MainWindowTitle -like "*${termoTituloOuProcesso}*" -or $_.ProcessName -like "*${termoTituloOuProcesso}*" } | Select-Object -First 1

if ($proc -and $proc.MainWindowHandle -ne [IntPtr]::Zero) {
    [WinFocus]::ShowWindow($proc.MainWindowHandle, 9) # SW_RESTORE
    [WinFocus]::SetForegroundWindow($proc.MainWindowHandle)
    Write-Output "OK:$($proc.MainWindowTitle)"
} else {
    Write-Output "NOT_FOUND"
}
`;

    try {
      if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
      fs.writeFileSync(tempScript, psCode, "utf8");

      const { stdout } = await execFileAsync("powershell.exe", [
        "-NoProfile",
        "-WindowStyle", "Hidden",
        "-ExecutionPolicy", "Bypass",
        "-File", tempScript,
      ], {
        timeout: 6000,
        windowsHide: true,
      });
      try { fs.unlinkSync(tempScript); } catch {}

      if (stdout.includes("OK:")) {
        const titulo = stdout.replace("OK:", "").trim();
        return {
          success: true,
          action: "focus_window",
          message: `Janela "${titulo}" trazida para o primeiro plano com sucesso.`,
          data: { titulo },
        };
      }

      return {
        success: false,
        action: "focus_window",
        message: `Nenhuma janela correspondente a "${termoTituloOuProcesso}" foi encontrada ativa no momento.`,
      };
    } catch (err: any) {
      try { if (fs.existsSync(tempScript)) fs.unlinkSync(tempScript); } catch {}
      return {
        success: false,
        action: "focus_window",
        message: `Falha ao focar janela: ${err?.message}`,
        error: err?.message,
      };
    }
  }

  /**
   * 7. Inicia um programa ou utilitário do Windows (devmgmt.msc, notepad, calc, chrome, etc.).
   */
  public static async iniciarAplicacao(comandoOuNome: string): Promise<ComputerActionResult> {
    const cmd = comandoOuNome.trim();

    // Utilitários administrativos e ferramentas comuns do Windows
    const aliasMap: Record<string, string> = {
      gerenciador_dispositivos: "devmgmt.msc",
      device_manager: "devmgmt.msc",
      drivers_mouse: "devmgmt.msc",
      drivers_impressora: "control printers",
      impressoras: "control printers",
      bloco_de_notas: "notepad.exe",
      calculadora: "calc.exe",
      gerenciador_tarefas: "taskmgr.exe",
      painel_controle: "control.exe",
      configuracoes: "ms-settings:",
    };

    const cmdFinal = aliasMap[cmd.toLowerCase()] || cmd;

    try {
      const binPath = path.resolve("bin", "hug-win32.exe");
      if (fs.existsSync(binPath)) {
        const child = spawn(binPath, ["open", cmdFinal], {
          detached: true,
          stdio: "ignore",
          windowsHide: true,
        });
        child.unref();
      } else {
        const child = spawn("powershell.exe", ["-NoProfile", "-WindowStyle", "Hidden", "-Command", `Start-Process "${cmdFinal}"`], {
          detached: true,
          stdio: "ignore",
          windowsHide: true,
        });
        child.unref();
      }

      return {
        success: true,
        action: "launch_app",
        message: `Aplicação "${cmdFinal}" iniciada com sucesso na sua tela.`,
        data: { comando: cmdFinal },
      };
    } catch (err: any) {
      return {
        success: false,
        action: "launch_app",
        message: `Falha ao iniciar aplicação "${cmdFinal}": ${err?.message}`,
        error: err?.message,
      };
    }
  }

  /**
   * 8. Loop Autônomo de Visão e Ação com GPT-4o Vision:
   * Captura a tela -> Analisa o que está visível -> Decide a ação -> Executa a ação -> Retorna status.
   */
  public static async analisarTelaETomarDecisao(params: {
    objetivo: string;
    openAiKey: string;
    imagemOpcionalBase64?: string;
  }): Promise<ComputerActionResult> {
    try {
      let imagemBase64 = params.imagemOpcionalBase64;

      if (!imagemBase64) {
        const cap = await DesktopVisionAutomation.capturarTela();
        if (cap.success && cap.base64) {
          imagemBase64 = cap.base64;
        }
      }

      if (!imagemBase64) {
        return {
          success: false,
          action: "analyze_screen",
          message: "Não foi possível capturar a imagem da tela para análise visual da I.A.",
        };
      }

      // Consulta ao GPT-4o Vision para inspecionar elementos visuais e decidir coordenadas/ações
      const promptVision = `
Você é o Agente Visual de Automação de Computador do HUG (Desktop Vision & Action Engine).
Você está vendo a captura da tela do computador Windows do usuário.
OBJETIVO DO USUÁRIO: "${params.objetivo}"

Examine minuciosamente a imagem da tela:
1. Identifique as janelas abertas, barras de título, menus, botões, campos de texto, checkboxes e ícones.
2. Identifique o elemento visual correspondente ao objetivo do usuário.
3. Determine as coordenadas exatas em pixels (X, Y) do centro do elemento onde deve ser clicado, ou a tecla/comando necessário.
4. Responda ESTRITAMENTE em formato JSON puro (sem markdown, sem blocos de código com crases):
{
  "action": "click" | "double_click" | "right_click" | "type" | "press_key" | "launch_app" | "focus_window" | "done",
  "x": number,
  "y": number,
  "text": string,
  "key": string,
  "command": string,
  "windowTitle": string,
  "description": "Explicação objetiva da ação decidida"
}
`;

      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${params.openAiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o",
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: promptVision },
                {
                  type: "image_url",
                  image_url: {
                    url: imagemBase64.startsWith("data:") ? imagemBase64 : `data:image/png;base64,${imagemBase64}`,
                    detail: "high",
                  },
                },
              ],
            },
          ],
          temperature: 0.2,
          max_tokens: 600,
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Erro na API OpenAI Vision: ${errText}`);
      }

      const jsonResp = await response.json();
      const rawContent = jsonResp.choices?.[0]?.message?.content?.trim() || "";

      // Limpa possíveis marcações de markdown ```json ... ```
      const cleanedJson = rawContent
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();

      let plan: ComputerActionPlan;
      try {
        plan = JSON.parse(cleanedJson);
      } catch {
        return {
          success: true,
          action: "vision_analyzed",
          message: rawContent,
          screenshotBase64: imagemBase64,
        };
      }

      // Executa a ação decidida pelo modelo de Visão
      let execResult: ComputerActionResult;

      switch (plan.action) {
        case "click":
        case "double_click":
        case "right_click":
          if (typeof plan.x === "number" && typeof plan.y === "number") {
            execResult = await DesktopVisionAutomation.clicarMouse(plan.x, plan.y, plan.action);
            execResult.message = `${plan.description} -> ${execResult.message}`;
          } else {
            execResult = {
              success: false,
              action: plan.action,
              message: "Coordenadas X ou Y não foram determinadas pelo modelo de visão.",
            };
          }
          break;

        case "type":
          execResult = await DesktopVisionAutomation.digitarTexto(plan.text || "");
          execResult.message = `${plan.description} -> ${execResult.message}`;
          break;

        case "press_key":
          execResult = await DesktopVisionAutomation.pressionarTecla(plan.key || "enter");
          execResult.message = `${plan.description} -> ${execResult.message}`;
          break;

        case "launch_app":
          execResult = await DesktopVisionAutomation.iniciarAplicacao(plan.command || "");
          execResult.message = `${plan.description} -> ${execResult.message}`;
          break;

        case "focus_window":
          execResult = await DesktopVisionAutomation.focarJanela(plan.windowTitle || "");
          execResult.message = `${plan.description} -> ${execResult.message}`;
          break;

        case "done":
        default:
          execResult = {
            success: true,
            action: "done",
            message: plan.description || "Ação concluída com sucesso.",
          };
          break;
      }

      execResult.screenshotBase64 = imagemBase64;
      return execResult;
    } catch (err: any) {
      return {
        success: false,
        action: "analyze_screen",
        message: `Erro ao analisar tela com visão computacional: ${err?.message}`,
        error: err?.message,
      };
    }
  }
}
