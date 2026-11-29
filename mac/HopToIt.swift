// Hop To It for Mac: a desktop app (Dock icon, normal window) that also keeps a
// bunny in the menu bar, with real macOS frosted glass behind it in Glass mode.
import Carbon.HIToolbox
import Cocoa
import ServiceManagement
import UserNotifications
import WebKit

private let defaultURL = "https://hoptrack-eta.vercel.app/"

// MARK: bunny drawing (same shapes as the web bunny, in its 240 x 132 space)

private func ellipse(_ cx: CGFloat, _ cy: CGFloat, _ rx: CGFloat, _ ry: CGFloat, rotate deg: CGFloat = 0) -> NSBezierPath {
  let p = NSBezierPath(ovalIn: NSRect(x: cx - rx, y: cy - ry, width: rx * 2, height: ry * 2))
  if deg != 0 {
    var t = AffineTransform(translationByX: cx, byY: cy)
    t.rotate(byDegrees: deg)
    t.translate(x: -cx, y: -cy)
    p.transform(using: t)
  }
  return p
}

private func quad(_ p: NSBezierPath, from p0: NSPoint, control c: NSPoint, to p2: NSPoint) {
  p.move(to: p0)
  p.curve(to: p2,
          controlPoint1: NSPoint(x: p0.x + 2 / 3 * (c.x - p0.x), y: p0.y + 2 / 3 * (c.y - p0.y)),
          controlPoint2: NSPoint(x: p2.x + 2 / 3 * (c.x - p2.x), y: p2.y + 2 / 3 * (c.y - p2.y)))
}

/// Draws the bunny in a y-down context already scaled to bunny units.
private func drawBunny(stroke: NSColor, fill: NSColor, blush: NSColor?, width: CGFloat, simple: Bool) {
  stroke.setStroke()
  let shapes = [ellipse(104, 34, 10.5, 27, rotate: -7), ellipse(136, 33, 10.5, 28, rotate: 6), ellipse(120, 86, 40, 32)]
  for s in shapes {
    s.lineWidth = width
    fill.setFill(); s.fill(); s.stroke()
  }
  if simple { return }
  if let blush = blush {
    blush.setFill()
    ellipse(96, 95, 6, 3.2).fill()
    ellipse(144, 95, 6, 3.2).fill()
  }
  stroke.setFill()
  ellipse(105, 84, 3.2, 3.2).fill()
  ellipse(135, 84, 3.2, 3.2).fill()
  let mouth = NSBezierPath()
  mouth.lineWidth = width * 0.8
  mouth.lineCapStyle = .round
  mouth.move(to: NSPoint(x: 120, y: 93)); mouth.line(to: NSPoint(x: 120, y: 96.5))
  quad(mouth, from: NSPoint(x: 120, y: 96.5), control: NSPoint(x: 117, y: 100.5), to: NSPoint(x: 113, y: 99))
  quad(mouth, from: NSPoint(x: 120, y: 96.5), control: NSPoint(x: 123, y: 100.5), to: NSPoint(x: 127, y: 99))
  mouth.stroke()
  let desk = NSBezierPath()
  desk.lineWidth = width; desk.lineCapStyle = .round
  desk.move(to: NSPoint(x: 70, y: 118)); desk.line(to: NSPoint(x: 170, y: 118))
  desk.stroke()
  for paw in [ellipse(101, 117, 13, 7), ellipse(139, 117, 13, 7)] {
    paw.lineWidth = width
    fill.setFill(); paw.fill(); paw.stroke()
  }
}

/// Paints one mask layer of the bunny drawing in a solid color.
private func tinted(_ mask: NSImage, _ color: NSColor) -> NSImage {
  NSImage(size: mask.size, flipped: false) { r in
    mask.draw(in: r)
    color.setFill()
    r.fill(using: .sourceIn)
    return true
  }
}

private func rgb(_ hex: Int, _ a: CGFloat = 1) -> NSColor {
  NSColor(red: CGFloat(hex >> 16 & 255) / 255, green: CGFloat(hex >> 8 & 255) / 255, blue: CGFloat(hex & 255) / 255, alpha: a)
}

/// Renders a square PNG of the app icon: the bunny drawing on a paper tile, in the paper theme colors.
private func iconPNG(size: Int, art: URL) -> Data? {
  guard let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size, bitsPerSample: 8,
                                   samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
                                   bytesPerRow: 0, bitsPerPixel: 0) else { return nil }
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
  let s = CGFloat(size)
  let inset = s * 100 / 1024, body = s - inset * 2
  let tileRect = NSRect(x: inset, y: inset, width: body, height: body)
  let tile = NSBezierPath(roundedRect: tileRect, xRadius: body * 0.225, yRadius: body * 0.225)
  NSGraphicsContext.saveGraphicsState()
  let shadow = NSShadow()
  shadow.shadowColor = rgb(0x34465c, 0.22); shadow.shadowBlurRadius = s * 0.02; shadow.shadowOffset = NSSize(width: 0, height: -s * 0.008)
  shadow.set()
  rgb(0xfbf8f1).setFill(); tile.fill()
  NSGraphicsContext.restoreGraphicsState()
  NSGradient(colors: [rgb(0xe3ebf2), rgb(0xfbf8f1)])!.draw(in: tile, angle: 90)
  let ink = rgb(0x34465c), btn = rgb(0x6f93b8), solid = rgb(0xffffff)
  let layers: [(String, NSColor)] = [("fill", solid), ("sleeves", btn.blended(withFraction: 0.66, of: solid)!),
                                     ("book", btn.blended(withFraction: 0.86, of: solid)!), ("lines", ink)]
  let h = body * 0.78, w = h * 371 / 440
  let artRect = NSRect(x: s / 2 - w / 2, y: inset + body * 0.08, width: w, height: h)
  for (name, color) in layers {
    if let mask = NSImage(contentsOf: art.appendingPathComponent("mascot-\(name).png")) {
      tinted(mask, color).draw(in: artRect)
    }
  }
  NSGraphicsContext.restoreGraphicsState()
  return rep.representation(using: .png, properties: [:])
}

private func menuBarImage() -> NSImage {
  let img = NSImage(size: NSSize(width: 18, height: 18), flipped: true) { _ in
    guard let cg = NSGraphicsContext.current?.cgContext else { return false }
    let k: CGFloat = 17 / 120
    cg.translateBy(x: 9 - 120 * k, y: 0.5 - 4 * k)
    cg.scaleBy(x: k, y: k)
    drawBunny(stroke: .black, fill: .clear, blush: nil, width: 1.5 / k, simple: true)
    return true
  }
  img.isTemplate = true
  return img
}

// MARK: app

/// The strip along the top of the window: grab it to move the window anywhere.
final class DragStrip: NSView {
  override var mouseDownCanMoveWindow: Bool { true }
  override func mouseDown(with event: NSEvent) { window?.performDrag(with: event) }
  override func resetCursorRects() { addCursorRect(bounds, cursor: .openHand) }
}

final class AppDelegate: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKUIDelegate, WKNavigationDelegate, WKDownloadDelegate, NSWindowDelegate {
  private var window: NSWindow!
  private var glass: NSVisualEffectView!
  fileprivate var web: WKWebView!
  private var status: NSStatusItem!
  private var pinItem: NSMenuItem!
  private var miniItem: NSMenuItem!
  private var sideItem: NSMenuItem!
  private var frameBeforeSidebar: NSRect?
  private var loginItem: NSMenuItem!
  private var isMini = false
  fileprivate var barPct = ""
  fileprivate var barTimer: [String: Any]?
  fileprivate var barTick: Timer?
  private var fullHeight: CGFloat = 760
  private let defaults = UserDefaults.standard
  fileprivate let gsLogin = GradescopeLogin()
  fileprivate let gsReader = GradescopeReader()
  fileprivate let icLogin = CampusLogin()

  private var siteURL: URL {
    URL(string: defaults.string(forKey: "url") ?? defaultURL) ?? URL(string: defaultURL)!
  }

  func applicationDidFinishLaunching(_ note: Notification) {
    buildMainMenu()
    buildWindow()
    buildStatusItem()
    registerHotKey()
    setupNotifications()
    show()
    // if the page ever comes up empty, load it again
    Timer.scheduledTimer(withTimeInterval: 20, repeats: true) { [weak self] _ in
      guard let self = self, !self.web.isLoading else { return }
      self.web.evaluateJavaScript("!!(document.querySelector('#card') && document.querySelector('#card').offsetHeight > 0)") { r, err in
        if err != nil || (r as? Bool) != true { self.reload() }
      }
    }
    // keep school deadlines fresh even while the window is hidden
    Timer.scheduledTimer(withTimeInterval: 5 * 60, repeats: true) { [weak self] _ in
      self?.web.evaluateJavaScript("window.hopSchoolSync && window.hopSchoolSync()")
    }
  }

  // Option + Command + B shows or hides the window from any app.
  private var hotKeyRef: EventHotKeyRef?
  private func registerHotKey() {
    var spec = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
    InstallEventHandler(GetApplicationEventTarget(), { _, _, userData in
      guard let userData = userData else { return noErr }
      let me = Unmanaged<AppDelegate>.fromOpaque(userData).takeUnretainedValue()
      DispatchQueue.main.async { me.toggleFromHotKey() }
      return noErr
    }, 1, &spec, Unmanaged.passUnretained(self).toOpaque(), nil)
    let id = EventHotKeyID(signature: OSType(0x484F_5054), id: 1)
    RegisterEventHotKey(UInt32(kVK_ANSI_B), UInt32(cmdKey | optionKey), id, GetApplicationEventTarget(), 0, &hotKeyRef)
  }
  func toggleFromHotKey() { toggleWindow() }

  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool { show(); return true }

  private func buildWindow() {
    let frame = NSRect(x: 0, y: 0, width: 390, height: fullHeight)
    window = NSWindow(contentRect: frame, styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
    window.titlebarAppearsTransparent = true
    window.titleVisibility = .hidden
    window.title = "Hop To It"
    window.isMovableByWindowBackground = true
    window.minSize = NSSize(width: 300, height: 180)
    window.isReleasedWhenClosed = false
    window.delegate = self
    window.backgroundColor = .clear
    window.isOpaque = false
    window.setFrameAutosaveName("HopToItMain")
    if !window.setFrameUsingName("HopToItMain") { window.center() }
    fullHeight = max(window.frame.height, 500)

    let root = NSView(frame: frame)
    root.autoresizingMask = [.width, .height]
    glass = NSVisualEffectView(frame: frame)
    glass.autoresizingMask = [.width, .height]
    glass.material = .popover
    glass.blendingMode = .behindWindow
    glass.state = .active
    root.addSubview(glass)

    let config = WKWebViewConfiguration()
    config.applicationNameForUserAgent = "HopToItMac/1.0"
    config.websiteDataStore = .default()
    config.userContentController.add(self, name: "hop")
    web = WKWebView(frame: frame, configuration: config)
    web.autoresizingMask = [.width, .height]
    web.setValue(false, forKey: "drawsBackground")
    web.uiDelegate = self
    web.navigationDelegate = self
    root.addSubview(web)

    let strip = DragStrip(frame: NSRect(x: 84, y: frame.height - 30, width: frame.width - 84, height: 30))
    strip.autoresizingMask = [.width, .minYMargin]
    root.addSubview(strip)

    window.contentView = root
    applyPin(defaults.bool(forKey: "pinned"))
    web.load(URLRequest(url: siteURL))
  }

  private func buildStatusItem() {
    // Start near the right side of the menu bar so the icon isn't hidden behind the notch.
    let positionKey = "NSStatusItem Preferred Position HopToItBunny"
    if defaults.object(forKey: positionKey) == nil { defaults.set(260, forKey: positionKey) }
    status = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
    status.autosaveName = "HopToItBunny"
    status.button?.image = menuBarImage()
    status.button?.toolTip = "Hop To It"
    let menu = NSMenu()
    let showItem = menu.addItem(withTitle: "Show Hop To It", action: #selector(toggleWindow), keyEquivalent: "b")
    showItem.keyEquivalentModifierMask = [.command, .option]
    sideItem = menu.addItem(withTitle: "Sidebar Mode", action: #selector(toggleSidebar), keyEquivalent: "")
    miniItem = menu.addItem(withTitle: "Mini Mode", action: #selector(toggleMini), keyEquivalent: "")
    pinItem = menu.addItem(withTitle: "Keep on Top", action: #selector(togglePin), keyEquivalent: "")
    loginItem = menu.addItem(withTitle: "Open at Login", action: #selector(toggleLogin), keyEquivalent: "")
    menu.addItem(.separator())
    menu.addItem(withTitle: "Reload", action: #selector(reload), keyEquivalent: "")
    menu.addItem(withTitle: "Quit Hop To It", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
    menu.items.forEach { if $0.action != #selector(NSApplication.terminate(_:)) { $0.target = self } }
    menu.delegate = self
    status.menu = menu
    refreshMenu()
  }

  private func buildMainMenu() {
    let main = NSMenu()
    let appItem = NSMenuItem(); main.addItem(appItem)
    let appMenu = NSMenu()
    appMenu.addItem(withTitle: "About Hop To It", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
    appMenu.addItem(.separator())
    appMenu.addItem(withTitle: "Reload", action: #selector(reload), keyEquivalent: "r").target = self
    appMenu.addItem(.separator())
    appMenu.addItem(withTitle: "Hide Hop To It", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
    let others = appMenu.addItem(withTitle: "Hide Others", action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h")
    others.keyEquivalentModifierMask = [.command, .option]
    appMenu.addItem(.separator())
    appMenu.addItem(withTitle: "Quit Hop To It", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
    appItem.submenu = appMenu
    let editItem = NSMenuItem(); main.addItem(editItem)
    let edit = NSMenu(title: "Edit")
    edit.addItem(withTitle: "Undo", action: Selector(("undo:")), keyEquivalent: "z")
    edit.addItem(withTitle: "Redo", action: Selector(("redo:")), keyEquivalent: "Z")
    edit.addItem(.separator())
    edit.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
    edit.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
    edit.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
    edit.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
    editItem.submenu = edit
    let viewItem = NSMenuItem(); main.addItem(viewItem)
    let view = NSMenu(title: "View")
    view.addItem(withTitle: "Mini Mode", action: #selector(toggleMini), keyEquivalent: "1").target = self
    view.addItem(withTitle: "Sidebar Mode", action: #selector(toggleSidebar), keyEquivalent: "2").target = self
    view.addItem(withTitle: "Keep on Top", action: #selector(togglePin), keyEquivalent: "t").target = self
    viewItem.submenu = view
    let windowItem = NSMenuItem(); main.addItem(windowItem)
    let win = NSMenu(title: "Window")
    win.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
    win.addItem(withTitle: "Zoom", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
    win.addItem(withTitle: "Close", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
    win.addItem(.separator())
    win.addItem(withTitle: "Bring All to Front", action: #selector(NSApplication.arrangeInFront(_:)), keyEquivalent: "")
    windowItem.submenu = win
    NSApp.windowsMenu = win
    NSApp.mainMenu = main
  }

  private func refreshMenu() {
    status.menu?.items.first?.title = window.isVisible ? "Hide Hop To It" : "Show Hop To It"
    miniItem.state = isMini ? .on : .off
    sideItem.state = frameBeforeSidebar != nil ? .on : .off
    pinItem.state = defaults.bool(forKey: "pinned") ? .on : .off
    loginItem.state = SMAppService.mainApp.status == .enabled ? .on : .off
  }

  fileprivate func show() {
    NSApp.activate(ignoringOtherApps: true)
    window.makeKeyAndOrderFront(nil)
  }

  @objc private func toggleWindow() {
    if window.isVisible && NSApp.isActive { window.orderOut(nil) } else { show() }
  }
  @objc private func toggleMini() {
    web.evaluateJavaScript("window.hopSetMini && window.hopSetMini(\(!isMini))")
    show()
  }
  @objc private func togglePin() { applyPin(!defaults.bool(forKey: "pinned")) }
  /// Docks the window as a full-height strip on the right edge of the screen, on top of other windows.
  @objc private func toggleSidebar() {
    if let previous = frameBeforeSidebar {
      frameBeforeSidebar = nil
      window.setFrame(previous, display: true, animate: true)
      applyPin(defaults.bool(forKey: "pinnedBeforeSidebar"))
    } else {
      if isMini { web.evaluateJavaScript("window.hopSetMini && window.hopSetMini(false)") }
      frameBeforeSidebar = window.frame
      defaults.set(defaults.bool(forKey: "pinned"), forKey: "pinnedBeforeSidebar")
      let screen = (window.screen ?? NSScreen.main)!.visibleFrame
      let width: CGFloat = 380
      window.setFrame(NSRect(x: screen.maxX - width, y: screen.minY, width: width, height: screen.height), display: true, animate: true)
      applyPin(true)
    }
    show()
    refreshMenu()
  }
  @objc private func reload() { web.load(URLRequest(url: siteURL)) }
  @objc private func toggleLogin() {
    do {
      if SMAppService.mainApp.status == .enabled { try SMAppService.mainApp.unregister() }
      else { try SMAppService.mainApp.register() }
    } catch {
      let a = NSAlert()
      a.messageText = "Could not change Open at Login"
      a.informativeText = "You can add Hop To It in System Settings, General, Login Items."
      a.runModal()
    }
    refreshMenu()
  }

  private func applyPin(_ on: Bool) {
    defaults.set(on, forKey: "pinned")
    window.level = on ? .floating : .normal
    window.collectionBehavior = on ? [.canJoinAllSpaces, .fullScreenAuxiliary] : []
  }

  private func setMini(_ mini: Bool) {
    if !isMini { fullHeight = window.frame.height }
    isMini = mini
    let top = window.frame.maxY
    if mini {
      web.evaluateJavaScript("(() => { const c = document.querySelector('.card'), f = c.querySelector('footer'); return Math.ceil(f.getBoundingClientRect().bottom + window.scrollY + parseFloat(getComputedStyle(c).paddingBottom)); })()") { [weak self] h, _ in
        guard let self = self else { return }
        let height = max(170, (h as? NSNumber).map { CGFloat(truncating: $0) } ?? 220)
        self.resize(width: 330, height: height, top: top)
      }
    } else {
      resize(width: max(window.frame.width, 360), height: max(fullHeight, 520), top: top)
    }
    refreshMenu()
  }

  private func resize(width: CGFloat, height: CGFloat, top: CGFloat) {
    var f = window.frame
    f.size = NSSize(width: width, height: height)
    f.origin.y = top - height
    window.setFrame(f, display: true, animate: true)
  }

  // MARK: page bridge

  func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
    guard let body = message.body as? [String: Any] else { return }
    if let mini = body["mini"] as? Bool, mini != isMini { setMini(mini) }
    if let bar = body["menubar"] as? [String: Any] {
      barPct = bar["pct"] as? String ?? ""
      barTimer = bar["timer"] as? [String: Any]
      updateMenuBarText()
    }
    if let sch = body["schedule"] as? [String: Any], let id = sch["id"] as? String, let at = sch["at"] as? Double {
      scheduleNotification(id: id, at: at, title: sch["title"] as? String ?? "hop to it", body: sch["body"] as? String ?? "")
    }
    // Google sign-in has to happen in a real browser (Google blocks it inside app windows)
    if let link = body["openURL"] as? String, let u = URL(string: link), u.scheme == "https", u.host == "accounts.google.com" {
      NSWorkspace.shared.open(u)
    }
    if body["gsLogin"] as? Bool == true { openGradescopeLogin() }
    if let link = body["icLogin"] as? String { openCampusLogin(link) }
    if body["icFetch"] as? Bool == true { fetchCampus() }
    if body["icLogout"] as? Bool == true { forgetCampus() }
    if body["gsFetch"] as? Bool == true { fetchGradescope() }
    if body["gsLogout"] as? Bool == true { forgetGradescope() }
    if let id = body["cancel"] as? String {
      UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [id])
    }
    if let isGlass = body["glass"] as? Bool {
      glass.isHidden = !isGlass
      let dark = body["dark"] as? Bool ?? false
      window.appearance = NSAppearance(named: dark ? .darkAqua : .aqua)
      window.backgroundColor = isGlass ? .clear : (dark ? NSColor(red: 0.082, green: 0.082, blue: 0.106, alpha: 1) : NSColor(red: 0.969, green: 0.957, blue: 0.937, alpha: 1))
      window.isOpaque = !isGlass
    }
  }

  // macOS can stop the web view's process (memory pressure, sleep); without this the window stays blank
  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { reload() }

  func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
    let html = "<html style='font:600 14px -apple-system;color:#8a8794;display:grid;place-items:center;height:100%'><body>No connection yet. Trying again...</body></html>"
    webView.loadHTMLString(html, baseURL: nil)
    DispatchQueue.main.asyncAfter(deadline: .now() + 8) { [weak self] in self?.reload() }
  }

  func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    if action.shouldPerformDownload { decisionHandler(.download); return }
    if let url = action.request.url, action.navigationType == .linkActivated, url.host != siteURL.host {
      NSWorkspace.shared.open(url); decisionHandler(.cancel); return
    }
    decisionHandler(.allow)
  }

  func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }

  func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
    let folder = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0]
    var url = folder.appendingPathComponent(suggestedFilename)
    var n = 1
    while FileManager.default.fileExists(atPath: url.path) {
      url = folder.appendingPathComponent("\((suggestedFilename as NSString).deletingPathExtension) \(n).\((suggestedFilename as NSString).pathExtension)")
      n += 1
    }
    completionHandler(url)
  }

  func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
    if let url = action.request.url { NSWorkspace.shared.open(url) }
    return nil
  }

  func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
    let a = NSAlert(); a.messageText = message
    a.beginSheetModal(for: window) { _ in completionHandler() }
  }

  func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
    let a = NSAlert(); a.messageText = message
    a.addButton(withTitle: "OK"); a.addButton(withTitle: "Cancel")
    a.beginSheetModal(for: window) { r in completionHandler(r == .alertFirstButtonReturn) }
  }

  func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
    let p = NSOpenPanel()
    p.canChooseFiles = true
    p.allowsMultipleSelection = parameters.allowsMultipleSelection
    p.beginSheetModal(for: window) { r in completionHandler(r == .OK ? p.urls : nil) }
  }

  func windowDidEndLiveResize(_ notification: Notification) {
    if !isMini { fullHeight = window.frame.height }
  }
  func windowDidBecomeKey(_ notification: Notification) { refreshMenu() }
}

// MARK: Gradescope through your own sign-in (works with school SSO)

private let gsBase = "https://www.gradescope.com"
private let gsUA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15"

/// Keeps a school sign-in across restarts: its cookies only last for the session, so they're saved in the keychain.
struct CookieVault {
  let service: String
  private var query: [String: Any] { [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: "cookies"] }
  func save(_ cookies: [HTTPCookie]) {
    let list = cookies.compactMap { c -> [String: String]? in
      var d: [String: String] = [:]
      c.properties?.forEach { d[$0.key.rawValue] = "\($0.value)" }
      d.removeValue(forKey: HTTPCookiePropertyKey.expires.rawValue)
      d.removeValue(forKey: HTTPCookiePropertyKey.discard.rawValue)
      return d
    }
    guard let data = try? JSONSerialization.data(withJSONObject: list) else { return }
    SecItemDelete(query as CFDictionary)
    var add = query; add[kSecValueData as String] = data
    SecItemAdd(add as CFDictionary, nil)
  }
  func load() -> [HTTPCookie] {
    var q = query; q[kSecReturnData as String] = true
    var out: AnyObject?
    guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let data = out as? Data,
          let list = try? JSONSerialization.jsonObject(with: data) as? [[String: String]] else { return [] }
    return list.compactMap { d in
      var props: [HTTPCookiePropertyKey: Any] = [:]
      d.forEach { props[HTTPCookiePropertyKey($0.key)] = $0.value }
      props[.expires] = Date().addingTimeInterval(30 * 86400)
      return HTTPCookie(properties: props)
    }
  }
  func clear() { SecItemDelete(query as CFDictionary) }
}
let GSKeychain = CookieVault(service: "HopToIt Gradescope")
let ICKeychain = CookieVault(service: "HopToIt Infinite Campus")

/// Watches the sign-in window and closes it once Gradescope shows your account.
final class GradescopeLogin: NSObject, WKNavigationDelegate, WKUIDelegate, NSWindowDelegate {
  var window: NSWindow?
  var done: (() -> Void)?
  private var finished = false
  func start() { finished = false }
  private func finish() {
    guard !finished else { return }
    finished = true
    let w = window; window = nil
    w?.close()
    done?()
  }
  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    guard let url = webView.url, url.host?.hasSuffix("gradescope.com") == true, !url.path.hasPrefix("/login") else { return }
    // signed in once Gradescope shows your courses, wherever it lands
    webView.evaluateJavaScript("!!document.querySelector('.courseBox, .courseList, a[href^=\\'/courses/\\']')") { [weak self] r, _ in
      if (r as? Bool) == true || url.path.hasPrefix("/account") { self?.finish() }
    }
  }
  // closing the window yourself also counts; the next sync tells if it worked
  func windowWillClose(_ notification: Notification) { finish() }
  // school sign-in pages sometimes open a popup; keep it in the same window
  func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
    if let url = action.request.url { webView.load(URLRequest(url: url)) }
    return nil
  }
}

extension AppDelegate {
  func openGradescopeLogin() {
    let w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 520, height: 700), styleMask: [.titled, .closable, .resizable], backing: .buffered, defer: false)
    w.title = "Sign in to Gradescope"
    w.isReleasedWhenClosed = false
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .default()
    let view = WKWebView(frame: w.contentView!.bounds, configuration: config)
    view.autoresizingMask = [.width, .height]
    view.customUserAgent = gsUA
    gsLogin.window = w
    gsLogin.start()
    w.delegate = gsLogin
    gsLogin.done = { [weak self] in
      WKWebsiteDataStore.default().httpCookieStore.getAllCookies { cookies in
        let mine = cookies.filter { $0.domain.contains("gradescope.com") }
        if !mine.isEmpty { GSKeychain.save(mine) }
        DispatchQueue.main.async {
          self?.web.evaluateJavaScript("window.hopGsSignedIn && window.hopGsSignedIn()")
          self?.show()
        }
      }
    }
    view.navigationDelegate = gsLogin
    view.uiDelegate = gsLogin
    w.contentView = view
    w.center()
    view.load(URLRequest(url: URL(string: "\(gsBase)/login")!))
    NSApp.activate(ignoringOtherApps: true)
    w.makeKeyAndOrderFront(nil)
  }

  func forgetGradescope() {
    GSKeychain.clear()
    let store = WKWebsiteDataStore.default().httpCookieStore
    store.getAllCookies { cookies in
      cookies.filter { $0.domain.contains("gradescope.com") }.forEach { store.delete($0) }
    }
  }

  /// Reads your Gradescope account and course pages in a hidden browser that shares the sign-in, then hands the HTML to the page.
  func fetchGradescope() {
    guard gsReader.busy == false else { return }
    let saved = GSKeychain.load()
    let store = WKWebsiteDataStore.default().httpCookieStore
    let group = DispatchGroup()
    saved.forEach { c in group.enter(); store.setCookie(c) { group.leave() } }
    group.notify(queue: .main) { [weak self] in
      guard let self = self else { return }
      self.gsReader.run { [weak self] payload in
        // keep the freshest sign-in for next time
        if payload["ok"] as? Bool == true {
          store.getAllCookies { cookies in
            let mine = cookies.filter { $0.domain.contains("gradescope.com") }
            if !mine.isEmpty { GSKeychain.save(mine) }
          }
        }
        self?.deliverGradescope(payload)
      }
    }
  }

  private func deliverGradescope(_ payload: [String: Any]) {
    guard let data = try? JSONSerialization.data(withJSONObject: payload),
          var json = String(data: data, encoding: .utf8) else { return }
    json = json.replacingOccurrences(of: "\u{2028}", with: "\\u2028").replacingOccurrences(of: "\u{2029}", with: "\\u2029")
    DispatchQueue.main.async { self.web.evaluateJavaScript("window.hopGsPages && window.hopGsPages(\(json))") }
  }
}

/// Loads Gradescope pages one at a time in an offscreen web view (same cookies as the sign-in window).
final class GradescopeReader: NSObject, WKNavigationDelegate {
  private var view: WKWebView?
  private var host: NSWindow?
  private var queue: [String] = []
  private var account = ""
  private var courses: [[String: String]] = []
  private var finish: (([String: Any]) -> Void)?
  private(set) var busy = false

  func run(_ done: @escaping ([String: Any]) -> Void) {
    busy = true; finish = done; account = ""; courses = []
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .default()
    let v = WKWebView(frame: NSRect(x: 0, y: 0, width: 1000, height: 800), configuration: config)
    v.customUserAgent = gsUA
    v.navigationDelegate = self
    view = v
    // web views only load reliably inside a window; keep this one invisible and offscreen
    let w = NSWindow(contentRect: NSRect(x: -3000, y: -3000, width: 1000, height: 800), styleMask: [.borderless], backing: .buffered, defer: false)
    w.isReleasedWhenClosed = false
    w.alphaValue = 0
    w.ignoresMouseEvents = true
    w.contentView = v
    w.orderBack(nil)
    host = w
    queue = ["/account"]
    next()
    DispatchQueue.main.asyncAfter(deadline: .now() + 90) { [weak self] in if self?.busy == true { self?.end(["ok": false]) } }
  }
  private func next() {
    guard let path = queue.first else {
      end(["ok": true, "account": account, "courses": courses, "path": "/account", "size": account.count]); return
    }
    view?.load(URLRequest(url: URL(string: gsBase + path)!))
  }
  private func end(_ payload: [String: Any]) {
    guard busy else { return }
    busy = false; view?.navigationDelegate = nil; view = nil
    host?.orderOut(nil); host = nil
    finish?(payload)
  }
  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    let path = queue.isEmpty ? "" : queue.removeFirst()
    if webView.url?.path.hasPrefix("/login") == true { end(["ok": false, "signedOut": true]); return }
    webView.evaluateJavaScript("document.documentElement.outerHTML") { [weak self] r, _ in
      guard let self = self else { return }
      let html = r as? String ?? ""
      if path == "/account" {
        self.account = html
        let re = try! NSRegularExpression(pattern: "href=\"/courses/(\\d+)\"")
        var ids: [String] = []
        for m in re.matches(in: html, range: NSRange(html.startIndex..., in: html)) {
          if let r = Range(m.range(at: 1), in: html), !ids.contains(String(html[r])) { ids.append(String(html[r])) }
        }
        self.queue = ids.prefix(8).map { "/courses/\($0)" }
      } else if let id = path.split(separator: "/").last {
        self.courses.append(["id": String(id), "html": html])
      }
      self.next()
    }
  }
  func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { skip() }
  func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { skip() }
  private func skip() { if !queue.isEmpty { queue.removeFirst() }; next() }
}

// MARK: menu bar text and notifications

extension AppDelegate: UNUserNotificationCenterDelegate {
  func setupNotifications() {
    let center = UNUserNotificationCenter.current()
    center.delegate = self
    center.requestAuthorization(options: [.alert, .sound]) { _, _ in }
    barTick = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in self?.updateMenuBarText() }
  }

  /// Shows the running timer (or today's %) next to the bunny. Ticks here, so it keeps going with the window hidden.
  func updateMenuBarText() {
    guard let button = status?.button else { return }
    var text = barPct
    if let t = barTimer, let kind = t["kind"] as? String {
      let now = Date().timeIntervalSince1970 * 1000
      let prefix = t["prefix"] as? String ?? ""
      switch kind {
      case "down": text = prefix + clockText(max(0, (t["end"] as? Double ?? now) - now) + 999)
      case "up": text = prefix + clockText(max(0, now - (t["start"] as? Double ?? now)))
      default: text = t["text"] as? String ?? ""
      }
    }
    let title = text.isEmpty ? "" : " \(text)"
    if button.title != title {
      button.attributedTitle = NSAttributedString(string: title, attributes: [.font: NSFont.monospacedDigitSystemFont(ofSize: 12, weight: .medium)])
      button.imagePosition = title.isEmpty ? .imageOnly : .imageLeft
    }
  }

  private func clockText(_ ms: Double) -> String {
    let s = Int(ms / 1000), h = s / 3600, m = (s % 3600) / 60, sec = s % 60
    return h > 0 ? String(format: "%d:%02d:%02d", h, m, sec) : String(format: "%02d:%02d", m, sec)
  }

  func scheduleNotification(id: String, at ms: Double, title: String, body: String) {
    let wait = ms / 1000 - Date().timeIntervalSince1970
    guard wait > 1 else { return }
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body
    content.sound = .default
    let request = UNNotificationRequest(identifier: id, content: content, trigger: UNTimeIntervalNotificationTrigger(timeInterval: wait, repeats: false))
    let center = UNUserNotificationCenter.current()
    center.removePendingNotificationRequests(withIdentifiers: [id])
    center.add(request)
  }

  func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification, withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
    done([.banner, .sound])
  }

  func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler done: @escaping () -> Void) {
    DispatchQueue.main.async { self.show() }
    done()
  }
}

extension AppDelegate: NSMenuDelegate {
  func menuWillOpen(_ menu: NSMenu) { refreshMenu() }
}

@main
enum Main {
  static func main() {
    let args = CommandLine.arguments
    if args.count == 4, args[1] == "--icons" {
      let dir = URL(fileURLWithPath: args[2]), art = URL(fileURLWithPath: args[3])
      try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
      for (name, px) in [("16x16", 16), ("16x16@2x", 32), ("32x32", 32), ("32x32@2x", 64), ("128x128", 128),
                         ("128x128@2x", 256), ("256x256", 256), ("256x256@2x", 512), ("512x512", 512), ("512x512@2x", 1024)] {
        try? iconPNG(size: px, art: art)?.write(to: dir.appendingPathComponent("icon_\(name).png"))
      }
      return
    }
    let app = NSApplication.shared
    let delegate = AppDelegate()
    app.delegate = delegate
    app.setActivationPolicy(.regular)
    app.run()
  }
}

// MARK: Infinite Campus through your own sign-in (every district has its own site)

/// Watches the district sign-in window and closes it once the student portal answers for your account.
final class CampusLogin: NSObject, WKNavigationDelegate, WKUIDelegate, NSWindowDelegate {
  var window: NSWindow?
  var host = ""
  var done: ((Bool) -> Void)?
  private var finished = false
  func start(host: String) { self.host = host; finished = false }
  private func finish(_ ok: Bool) {
    guard !finished else { return }
    finished = true
    let w = window; window = nil
    w?.close()
    done?(ok)
  }
  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    guard webView.url?.host == host else { return }
    // signed in once the portal's assignment list answers with data
    let probe = "const r = await fetch('/campus/api/portal/assignment/listView', { credentials: 'include', headers: { accept: 'application/json' } }); return r.ok && (r.headers.get('content-type') || '').includes('json');"
    webView.callAsyncJavaScript(probe, arguments: [:], in: nil, in: .page) { [weak self] result in
      if case .success(let v) = result, (v as? Bool) == true { self?.finish(true) }
    }
  }
  // closing the window yourself counts as giving up for now
  func windowWillClose(_ notification: Notification) { finish(false) }
  // district sign-in pages (Google, Clever) sometimes open a popup; keep it in the same window
  func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
    if let url = action.request.url { webView.load(URLRequest(url: url)) }
    return nil
  }
}

extension AppDelegate {
  private var campusURL: URL? {
    guard let s = UserDefaults.standard.string(forKey: "icURL"), let u = URL(string: s), u.scheme == "https", u.host != nil else { return nil }
    return u
  }
  private func campusCookies(_ all: [HTTPCookie], host: String) -> [HTTPCookie] {
    all.filter { c in let d = c.domain.hasPrefix(".") ? String(c.domain.dropFirst()) : c.domain; return host == d || host.hasSuffix("." + d) }
  }

  /// Opens the link you use to sign in to Infinite Campus in a window, so district logins work.
  func openCampusLogin(_ link: String) {
    guard let u = URL(string: link), u.scheme == "https", let host = u.host else { return }
    UserDefaults.standard.set(link, forKey: "icURL")
    let w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 560, height: 740), styleMask: [.titled, .closable, .resizable], backing: .buffered, defer: false)
    w.title = "Sign in to Infinite Campus"
    w.isReleasedWhenClosed = false
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .default()
    let view = WKWebView(frame: w.contentView!.bounds, configuration: config)
    view.autoresizingMask = [.width, .height]
    view.customUserAgent = gsUA
    icLogin.window = w
    icLogin.start(host: host)
    w.delegate = icLogin
    icLogin.done = { [weak self] ok in
      WKWebsiteDataStore.default().httpCookieStore.getAllCookies { cookies in
        guard let self = self else { return }
        let mine = self.campusCookies(cookies, host: host)
        if ok && !mine.isEmpty { ICKeychain.save(mine) }
        DispatchQueue.main.async {
          self.web.evaluateJavaScript("window.hopIcSignedIn && window.hopIcSignedIn(\(ok && !mine.isEmpty))")
          self.show()
        }
      }
    }
    view.navigationDelegate = icLogin
    view.uiDelegate = icLogin
    w.contentView = view
    w.center()
    view.load(URLRequest(url: u))
    NSApp.activate(ignoringOtherApps: true)
    w.makeKeyAndOrderFront(nil)
  }

  func forgetCampus() {
    ICKeychain.clear()
    if let host = campusURL?.host {
      let store = WKWebsiteDataStore.default().httpCookieStore
      store.getAllCookies { [weak self] cookies in self?.campusCookies(cookies, host: host).forEach { store.delete($0) } }
    }
    UserDefaults.standard.removeObject(forKey: "icURL")
  }

  /// Reads the student portal's assignment list with the saved sign-in and hands it to the page.
  func fetchCampus() {
    guard let host = campusURL?.host else { return }
    var saved = ICKeychain.load()
    guard !saved.isEmpty else { deliverCampus(["ok": false, "signedOut": true]); return }
    var req = URLRequest(url: URL(string: "https://\(host)/campus/api/portal/assignment/listView")!)
    req.httpShouldHandleCookies = false
    HTTPCookie.requestHeaderFields(with: saved).forEach { req.setValue($0.value, forHTTPHeaderField: $0.key) }
    req.setValue("application/json", forHTTPHeaderField: "Accept")
    req.setValue(gsUA, forHTTPHeaderField: "User-Agent")
    req.timeoutInterval = 30
    URLSession.shared.dataTask(with: req) { [weak self] data, resp, _ in
      let http = resp as? HTTPURLResponse
      // the portal refreshes its session cookies; keep the newest ones
      if let http = http, let url = http.url, let fields = http.allHeaderFields as? [String: String] {
        let fresh = HTTPCookie.cookies(withResponseHeaderFields: fields, for: url)
        if !fresh.isEmpty {
          saved = saved.filter { old in !fresh.contains { $0.name == old.name } } + fresh
          ICKeychain.save(saved)
        }
      }
      guard http?.statusCode == 200, let data = data, let list = try? JSONSerialization.jsonObject(with: data) as? [Any] else {
        let code = http?.statusCode ?? 0
        self?.deliverCampus(["ok": false, "signedOut": code == 401 || code == 403 || code == 200 || (300..<400).contains(code), "status": code])
        return
      }
      self?.deliverCampus(["ok": true, "host": host, "items": list])
    }.resume()
  }

  private func deliverCampus(_ payload: [String: Any]) {
    guard let data = try? JSONSerialization.data(withJSONObject: payload), var json = String(data: data, encoding: .utf8) else { return }
    json = json.replacingOccurrences(of: "\u{2028}", with: "\\u2028").replacingOccurrences(of: "\u{2029}", with: "\\u2029")
    DispatchQueue.main.async { self.web.evaluateJavaScript("window.hopIcData && window.hopIcData(\(json))") }
  }
}
