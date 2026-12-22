#Requires AutoHotkey v2.0
#SingleInstance Force

; The keyboard hook, not RegisterHotKey: with the hook, AutoHotkey masks the Alt
; release that ends Ctrl+Alt+<key>. Without it, letting go of Ctrl before Alt is a
; lone Alt tap to the app in front - its menu bar activates and swallows the paste
; (reproduced: 1 paste in 3 lost). In Epic it could swallow Alt+J the same way.
#UseHook true

; EpicPaste.ahk - paste the template's report sections into Epic.
;
;   Ctrl+Alt+V in the TEMPLATE, then click into the case in EPIC:
;
;     1. The hotkey copies every section and holds them in memory.
;     2. Your next click inside the Epic window starts the fill (Esc cancels; it
;        gives up after ArmSeconds). It fills Epic's fields with its own keys,
;        without ever leaving Epic -
;
;          Alt+J  enter result (lands in Final Diagnosis)  <- Final
;          Alt+2  Comment                                  <- Comment
;          Alt+3  Clinical information                     cleared *
;          Alt+4  Microscopic description                  <- Microscopic
;          Alt+8  Peripheral blood results                 <- PB Results (CBC)
;
;        * Epic auto-fills the CBC into Clinical information. It is cleared only
;          when the template has a CBC to put in Alt+8, so the CBC is never
;          removed without its replacement going in.
;
;   (Ctrl+Alt+V pressed in Epic also fills it, if the template was copied.)
;
;   WHY THE CLICK. The first version did it from Epic: hop to the template, copy,
;   hop back, type. Under Citrix the hop back left the remote session's keyboard
;   focus somewhere other than where the user's click had put it, and Alt+J
;   opened the SmartPhrase editor instead of entering the result - no settle
;   delay helped (3 s did not), while the same Alt+J sent after the user had been
;   back in Epic on their own worked. So the script never switches windows into
;   Epic: the user's own click does, and the fill starts from it.
;
;   Ctrl+Alt+1/2/4/8   Paste just that one section where the cursor is (the digit
;                      is the Epic Alt key; 1 is Final Diagnosis). Uses the held
;                      sections if there are any, otherwise fetches it.
;
; Esc during a run stops it before the next field.
;
; The held sections live in memory only, never on disk. They are dropped after
; one fill (so they cannot land in the next case) and after StageMinutes.
; The last section pasted is left on the clipboard.
;
; The template must be the ACTIVE tab in its browser window (an inactive tab's
; title is not the window's title, so it cannot be found).
;
; The template side is MarrowReport.js: Ctrl+Alt+Shift+<digit> clicks the copy
; button whose config entry has that `shortcut`. The shortcuts ARE the Epic Alt
; digits, so a section's `digit` below is both.

; ---- settings ---------------------------------------------------------------

; Run in this order. `keys` reaches the field (Epic's own hotkey). `digit` is the
; template section pasted there. `clearIf` clears the field instead of pasting,
; and only when the template has that section. `wait` (ms) overrides FieldDelay
; after the keys, for steps that open a screen rather than move between fields.
; A step with nothing to paste is skipped, except Alt+J, which always runs.
Steps := [
    {keys: "!j", digit: "1", name: "Final Diagnosis", wait: 2000, always: true},
    {keys: "!2", digit: "2", name: "Comment"},
    {keys: "!3", clearIf: "8", name: "Clinical information"},
    {keys: "!4", digit: "4", name: "Microscopic description"},
    {keys: "!8", digit: "8", name: "Peripheral blood results"}
]

PasteAllHotkey := "^!v"
SingleHotkeys  := true      ; Ctrl+Alt+<digit> pastes one section where the cursor is

; Minutes the copied sections are held before they are dropped unused.
StageMinutes := 10

; Seconds after Ctrl+Alt+V in the template during which a click inside Epic
; starts the fill. After that the click is just a click.
ArmSeconds := 60

; Pause (ms) after that click before Alt+J, so Epic has taken the click first.
ClickSettle := 700

; Sent after reaching a field, before pasting. "^{End}" adds to the end of
; whatever is already there; "^a" replaces it (a second run then overwrites
; instead of duplicating); "" pastes wherever Epic put the cursor.
CaretOnEntry := "^{End}"

; How keys are sent. Citrix drops keystrokes sent in AutoHotkey's default
; instant burst (SendInput), modifier combinations like Alt+J above all, so they
; go one at a time: KeyDelay ms between keys, each held down KeyPress ms.
KeyDelay := 30
KeyPress := 40

; true: pause before each Epic step and show what is about to be sent; F8 sends
; it, Esc stops. For finding which step goes wrong; false for normal use.
StepMode := false

; Timing (ms). If a paste comes through empty or as the previous section, raise
; PasteDelay (Citrix copies the clipboard across with a lag). If a field is
; missed because Epic was still moving to it, raise FieldDelay.
StartSettle := 500          ; after Ctrl+Alt+V is let go, before Alt+J
FieldDelay  := 500          ; after a field's hotkey, before typing in it
PasteDelay  := 300          ; after loading the clipboard, before Ctrl+V
AfterPaste  := 600          ; after a paste, before the next field

; Seconds to wait for the template to put one section on the clipboard (tried
; twice). An empty section never arrives, so twice this is what it costs.
CopyTimeout := 0.75

; Write EpicPaste.log next to this script: each step, program names, timings and
; character counts, never report text or window titles. Turn off once it works.
DebugLog := true

; Epic's program name(s), e.g. ["Hyperdrive.exe"] or, under Citrix,
; ["CDViewer.exe", "wfica32.exe"] (Task Manager > Details shows it). Empty means
; any window that is not a browser - set it to rule out pasting into the wrong app.
EpicExes := ["wfica32.exe"]      ; Epic runs in Citrix on this machine

; Window titles that identify the template (each page's title, from its config).
TemplateTitles := ["Bone Marrow Template", "Peripheral Blood Template"]

; Only browser windows are searched, so an editor showing a template file never matches.
BrowserExes := ["chrome.exe", "msedge.exe", "firefox.exe"]

; ---- hotkeys ----------------------------------------------------------------

SendMode "Event"
SetKeyDelay KeyDelay, KeyPress

Staged := 0                 ; {copies: Map, time: A_TickCount} once the template is copied
ArmedUntil := 0             ; A_TickCount until which a click in Epic starts the fill

Hotkey PasteAllHotkey, PasteAll
; Pass-through (~): the click still reaches Epic, which is the point of it.
Hotkey "~LButton Up", ClickInEpic
Hotkey "~Esc", CancelArmed
if SingleHotkeys
    for step in Steps
        if step.HasProp("digit")
            Hotkey "^!" . step.digit, PasteOne.Bind(step)

A_IconTip := "Epic paste`nCtrl+Alt+V in the template, then Ctrl+Alt+V in Epic"

; ---- Ctrl+Alt+V -------------------------------------------------------------

PasteAll(*) {
    ReleaseModifiers()
    active := WinExist("A")
    Log("=== Ctrl+Alt+V from: " . ProcName(active))

    if IsTemplate(active) {
        if CopyAll(active)
            Arm()
        return
    }
    if !IsEpic(active) {
        Tip("Press Ctrl+Alt+V in the template, then click into the case in Epic.", 6000)
        return
    }
    copies := TakeStaged()
    if !copies {
        Tip("Nothing copied yet.`nPress Ctrl+Alt+V in the template, then click into the case in Epic.", 6000)
        return
    }
    Disarm()
    FillEpic(copies)
}

; ---- the click that starts the fill -----------------------------------------

Arm() {
    global ArmedUntil
    ArmedUntil := A_TickCount + ArmSeconds * 1000
    ToolTip("Copied. Click into the case in Epic to fill it.   Esc: cancel")
    SetTimer ExpireArmed, -(ArmSeconds * 1000)
}

Disarm() {
    global ArmedUntil
    ArmedUntil := 0
    SetTimer ExpireArmed, 0
    ToolTip
}

ExpireArmed() {
    if !ArmedUntil
        return
    Disarm()
    Log("armed click expired")
    Tip("Fill cancelled: no click in Epic. The sections are still copied; Ctrl+Alt+V in Epic fills them.", 6000)
}

CancelArmed(*) {
    global Staged
    if !ArmedUntil
        return
    Disarm()
    Staged := 0
    Log("armed click cancelled by Esc")
    Tip("Cancelled.")
}

; Only a click INSIDE an Epic window counts - judged by the window under the
; pointer, so clicking Epic's taskbar button (which switches without a click in
; Epic, the case that misplaced the focus) does not start the fill.
ClickInEpic(*) {
    if !ArmedUntil || A_TickCount > ArmedUntil
        return
    MouseGetPos(, , &under)
    if !IsEpic(under)
        return
    Disarm()
    Log("click in Epic: starting the fill")
    copies := TakeStaged()
    if !copies {
        Tip("The copied sections expired. Press Ctrl+Alt+V in the template again.", 6000)
        return
    }
    Sleep ClickSettle
    FillEpic(copies, false)
}

; Step 1, in the template: copy every section and hold it.
CopyAll(template) {
    global Staged
    digits := []
    for step in Steps
        if step.HasProp("digit")
            digits.Push(step.digit)
    copies := CopyFromTemplate(template, digits)
    if !copies
        return false
    if !copies.Count {
        Staged := 0
        Tip("Nothing to copy: every section in the template is empty.")
        return false
    }
    Staged := {copies: copies, time: A_TickCount}
    Log("held " . copies.Count . " sections")
    return true
}

; The held sections, if fresh; 0 otherwise. Taking them drops them, so one copy
; fills one case.
TakeStaged() {
    global Staged
    if !IsObject(Staged)
        return 0
    copies := Staged.copies
    fresh := (A_TickCount - Staged.time) < StageMinutes * 60000
    Staged := 0
    return fresh ? copies : 0
}

; Step 2, in Epic: walk the fields. Never leaves Epic.
FillEpic(copies, fromHotkey := true) {
    if fromHotkey
        Sleep StartSettle
    done := []
    for step in Steps {
        paste := step.HasProp("digit") && copies.Has(step.digit)
        clear := step.HasProp("clearIf") && copies.Has(step.clearIf)
        if !(paste || clear || step.HasProp("always"))
            continue

        if GetKeyState("Esc", "P") {
            Log("stopped by Esc")
            Tip("Stopped.`nDone: " . Join(done), 6000)
            return
        }
        ; Another program taking focus mid-run would otherwise get the keys. Checked
        ; by PROGRAM, not by window: under Citrix every Epic window is its own local
        ; window, and Alt+J may open the result editor as a new one.
        active := WinExist("A")
        if !IsEpic(active) {
            Log("stopped before " . step.name . ": active is " . ProcName(active))
            Tip("Epic lost focus, so the run stopped.`nDone: " . Join(done), 6000)
            return
        }

        if StepMode {
            ToolTip("Next: " . KeyText(step.keys) . " (" . step.name . (clear ? ", then clear it" : paste ? ", then paste" : "") . ")`nF8: go     Esc: stop", 20, 20)
            ih := InputHook("L0")
            ih.KeyOpt("{F8}{Escape}", "ES")
            ih.Start()
            ih.Wait()
            ToolTip
            if (ih.EndKey != "F8") {
                Log("stopped by Esc before " . step.name)
                Tip("Stopped.`nDone: " . Join(done), 6000)
                return
            }
            Sleep 300
        }

        ; Progress, so a run that goes wrong shows which step it was on.
        ToolTip("EpicPaste: " . KeyText(step.keys) . "  " . step.name . (clear ? " (clearing)" : ""), 20, 20)
        Log(step.name . ": sending " . step.keys)
        Send step.keys
        Sleep step.HasProp("wait") ? step.wait : FieldDelay

        if clear {
            Send "^a"
            Sleep 100
            Send "{Delete}"
            Sleep AfterPaste
            done.Push(step.name . " cleared")
            Log(step.name . ": cleared")
        } else if paste {
            if (CaretOnEntry != "")
                Send CaretOnEntry
            A_Clipboard := copies[step.digit]
            Sleep PasteDelay
            Send "^v"
            Sleep AfterPaste
            done.Push(step.name)
            Log(step.name . ": pasted")
        }
    }
    Log("done")
    Tip("Done: " . Join(done), 5000)
}

; ---- Ctrl+Alt+<digit> -------------------------------------------------------

PasteOne(step, *) {
    global Staged
    ReleaseModifiers()
    target := WinExist("A")
    Log("--- Ctrl+Alt+" . step.digit . " from: " . ProcName(target))

    ; Held sections first: no window switching at all.
    if IsObject(Staged) && (A_TickCount - Staged.time) < StageMinutes * 60000 && !IsTemplate(target) {
        if !Staged.copies.Has(step.digit) {
            Tip("Nothing pasted: " . step.name . " is empty in the template.")
            return
        }
        A_Clipboard := Staged.copies[step.digit]
        Sleep PasteDelay
        Send "^v"
        Log("pasted from held sections")
        return
    }

    template := FindTemplate()
    if !template {
        Tip("Template not found. Open it in the browser and make it the active tab.")
        return
    }
    copies := CopyFromTemplate(template, [step.digit])
    if !copies
        return

    ; Pressed while already in the template: copy only, there is nowhere to paste.
    if (template = target) {
        Tip(copies.Count ? step.name . " copied." : "Nothing to copy: " . step.name . " is empty.")
        return
    }

    WinActivate target
    back := WinWaitActive(target, , 2)
    Log("back in target: " . (back ? "yes" : "NO"))
    if !back {
        Tip("Could not return to Epic.")
        return
    }
    if !copies.Count {
        Tip("Nothing pasted: " . step.name . " is empty in the template.")
        return
    }
    Sleep PasteDelay
    Send "^v"
    Log("pasted")
}

; ---- helpers ----------------------------------------------------------------

; Wait for the hotkey to be let go. Otherwise Ctrl/Alt can still be down when
; the keys go out, and Epic receives Ctrl+Alt+J instead of Alt+J.
ReleaseModifiers() {
    KeyWait "Ctrl", "T1"
    KeyWait "Alt", "T1"
    KeyWait "Shift", "T1"
}

; "!j" -> "Alt+J", for the on-screen progress.
KeyText(keys) {
    keys := StrReplace(keys, "+", "Shift+")
    keys := StrReplace(keys, "^", "Ctrl+")
    keys := StrReplace(keys, "!", "Alt+")
    return StrUpper(keys)
}

ProcName(hwnd) {
    try return WinGetProcessName(hwnd)
    return "(none)"
}

IsEpic(hwnd) {
    try exe := WinGetProcessName(hwnd)
    catch
        return false
    if EpicExes.Length
        return HasValue(EpicExes, exe)
    return !HasValue(BrowserExes, exe)
}

IsTemplate(hwnd) {
    try {
        exe := WinGetProcessName(hwnd)
        title := WinGetTitle(hwnd)
    } catch {
        return false
    }
    if !HasValue(BrowserExes, exe)
        return false
    for t in TemplateTitles
        if InStr(title, t)
            return true
    return false
}

; Bring the template forward (if it is not already) and copy each section in
; turn. Returns a Map of digit -> clipboard contents (all formats, so the
; formatting survives), holding only the sections that had text; 0 if the
; template would not come forward.
CopyFromTemplate(template, digits) {
    tries := 1
    if !WinActive(template) {
        WinActivate template
        if !WinWaitActive(template, , 2) {
            Tip("Could not bring the template forward.")
            return 0
        }
        tries := 2      ; a chord sent while the page is still taking focus can be lost
    }
    copies := Map()
    for digit in digits {
        ; Emptied first so ClipWait can tell a fresh copy from what was already there.
        loop tries {
            A_Clipboard := ""
            t := A_TickCount
            Send "^!+" . digit
            got := ClipWait(CopyTimeout, 1)
            Log("copy " . digit . " try " . A_Index . ": " . (got ? "got " . StrLen(A_Clipboard) . " chars" : "nothing") . " in " . (A_TickCount - t) . " ms")
            if got {
                copies[digit] := ClipboardAll()
                break
            }
        }
    }
    return copies
}

; What the script did, step by step, for diagnosing a paste that went wrong.
; Never the report text or a window title (an Epic title can name a patient):
; only steps, program names, timings and character counts.
Log(line) {
    if !DebugLog
        return
    try FileAppend FormatTime(, "HH:mm:ss") . "  " . line . "`n", A_ScriptDir . "\EpicPaste.log"
}

; Topmost first, so with two templates open the one used most recently wins.
FindTemplate() {
    for hwnd in WinGetList()
        if IsTemplate(hwnd)
            return hwnd
    return 0
}

HasValue(list, value) {
    for item in list
        if (item = value)
            return true
    return false
}

Join(list) {
    out := ""
    for item in list
        out .= (out = "" ? "" : ", ") . item
    return out = "" ? "nothing" : out
}

Tip(message, duration := 3000) {
    ToolTip message
    SetTimer () => ToolTip(), -duration
}
