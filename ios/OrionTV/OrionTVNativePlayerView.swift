import AVFoundation
import AVKit
import Foundation
import SwiftUI
import UIKit
import VideoToolbox

@objc(OrionTVNativePlayerManager)
final class OrionTVNativePlayerManager: RCTViewManager {
  override static func requiresMainQueueSetup() -> Bool {
    true
  }

  override func view() -> UIView! {
    OrionTVNativePlayerView(frame: .zero)
  }

  @objc func pause(_ reactTag: NSNumber) {
    bridge.uiManager.addUIBlock { _, viewRegistry in
      if let view = viewRegistry?[reactTag] as? OrionTVNativePlayerView {
        view.pausePlayback()
      }
    }
  }

  @objc func play(_ reactTag: NSNumber) {
    bridge.uiManager.addUIBlock { _, viewRegistry in
      if let view = viewRegistry?[reactTag] as? OrionTVNativePlayerView {
        view.resumePlayback()
      }
    }
  }
}

private final class OrionAVPlayerViewController: AVPlayerViewController {
  var onWillDismiss: (() -> Void)?

  override func viewDidDisappear(_ animated: Bool) {
    super.viewDidDisappear(animated)
    if isBeingDismissed || isMovingFromParent {
      onWillDismiss?()
    }
  }
}

final class OrionTVNativePlayerView: UIView, AVPlayerViewControllerDelegate {
  // MARK: - React Props
  @objc var url: NSString = "" {
    didSet {
      if oldValue != url {
        pendingURLReload = true
        scheduleApplyProps()
      }
    }
  }

  @objc var title: NSString = "" {
    didSet {
      if oldValue != title {
        scheduleMetadataUpdate()
      }
    }
  }

  @objc var subtitle: NSString = "" {
    didSet {
      if oldValue != subtitle {
        scheduleMetadataUpdate()
      }
    }
  }

  @objc var initialPositionMillis: NSNumber = 0
  @objc var introEndTimeMillis: NSNumber = 0 {
    didSet {
      if oldValue != introEndTimeMillis {
        scheduleMenuAndActionsUpdate()
      }
    }
  }

  @objc var outroStartTimeMillis: NSNumber = 0 {
    didSet {
      if oldValue != outroStartTimeMillis {
        scheduleMenuAndActionsUpdate()
      }
    }
  }

  @objc var playbackRate: NSNumber = 1.0 {
    didSet {
      applyPlaybackRateIfLoaded()
    }
  }

  @objc var episodes: NSArray = [] {
    didSet {
      scheduleMenuAndActionsUpdate()
    }
  }

  @objc var currentEpisodeIndex: NSNumber = 0 {
    didSet {
      if oldValue != currentEpisodeIndex {
        scheduleMenuAndActionsUpdate()
      }
    }
  }

  @objc var sources: NSArray = [] {
    didSet {
      scheduleMenuAndActionsUpdate()
    }
  }

  @objc var currentSource: NSString = "" {
    didSet {
      if oldValue != currentSource {
        scheduleMenuAndActionsUpdate()
      }
    }
  }

  // MARK: - React Events
  @objc var onPlaybackStatus: RCTDirectEventBlock?
  @objc var onVideoError: RCTDirectEventBlock?
  @objc var onSelectEpisode: RCTDirectEventBlock?
  @objc var onSelectSource: RCTDirectEventBlock?
  @objc var onRateChange: RCTDirectEventBlock?
  @objc var onMarkIntro: RCTDirectEventBlock?
  @objc var onMarkOutro: RCTDirectEventBlock?
  @objc var onClearIntro: RCTDirectEventBlock?
  @objc var onClearOutro: RCTDirectEventBlock?
  @objc var onDismiss: RCTDirectEventBlock?

  // MARK: - Private Player State
  private var player = AVPlayer()
  private var playerController: OrionAVPlayerViewController?
  private var hasPresented = false
  private var isPresenting = false
  private var isDismissedByUser = false
  private var presentRetryCount = 0
  private var isCleanedUp = false
  private var loadedURLString: String = ""
  private var pendingURLReload = false
  private var scheduledApply = false
  private var hasAppliedInitialSeek = false
  private var lastReportedRate: Float = 1.0
  private var lastMenuActionHash: Int = 0
  private var currentContextActionMode: ContextActionMode = .none
  private let infoState = OrionPlaybackInfoState()
  private var overlayHostController: UIHostingController<OrionPlayerOverlayView>?

  private var timeObserverToken: Any?
  private var itemStatusObservation: NSKeyValueObservation?
  private var itemPlaybackLikelyObservation: NSKeyValueObservation?
  private var playerRateObservation: NSKeyValueObservation?
  private var playerTimeControlObservation: NSKeyValueObservation?
  private var didPlayToEndObserver: NSObjectProtocol?

  private enum ContextActionMode: Equatable {
    case none
    case skipIntro
    case nextEpisode
  }

  override init(frame: CGRect) {
    super.init(frame: frame)
    backgroundColor = .black
    setupAudioSession()
    setupPlayerObservers()
  }

  required init?(coder: NSCoder) {
    super.init(coder: coder)
    backgroundColor = .black
    setupAudioSession()
    setupPlayerObservers()
  }

  deinit {
    cleanup()
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    NSLog("[OrionNativePlayer] didMoveToWindow window=\(window != nil) hasPresented=\(hasPresented) isDismissed=\(isDismissedByUser)")
    if window != nil && !hasPresented && !isDismissedByUser && !isCleanedUp {
      DispatchQueue.main.async { [weak self] in
        self?.presentPlayerControllerIfNeeded()
      }
      if !(url as String).isEmpty {
        pendingURLReload = true
        scheduleApplyProps()
      }
    } else if window == nil && !isCleanedUp {
      // Wait briefly before cleaning up in case React Navigation temporarily detaches during transition
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { [weak self] in
        guard let self, self.window == nil, !self.hasPresented else { return }
        self.cleanup()
      }
    }
  }

  func pausePlayback() {
    DispatchQueue.main.async { [weak self] in
      self?.player.pause()
    }
  }

  func resumePlayback() {
    DispatchQueue.main.async { [weak self] in
      guard let self else { return }
      self.player.play()
      self.applyPlaybackRateIfLoaded()
    }
  }

  private func setupAudioSession() {
    try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback)
    try? AVAudioSession.sharedInstance().setActive(true)
  }

  private func setupPlayerObservers() {
    let interval = CMTime(seconds: 0.5, preferredTimescale: CMTimeScale(NSEC_PER_SEC))
    timeObserverToken = player.addPeriodicTimeObserver(forInterval: interval, queue: .main) { [weak self] _ in
      self?.emitPlaybackStatus(didJustFinish: false)
      self?.refreshContextualActions()
    }

    playerRateObservation = player.observe(\.rate, options: [.new]) { [weak self] player, _ in
      DispatchQueue.main.async {
        guard let self else { return }
        let rate = player.rate
        if rate > 0 && abs(rate - self.lastReportedRate) > 0.01 {
          self.lastReportedRate = rate
          self.onRateChange?(["rate": rate])
        }
        self.emitPlaybackStatus(didJustFinish: false)
      }
    }

    playerTimeControlObservation = player.observe(\.timeControlStatus, options: [.new]) { [weak self] _, _ in
      DispatchQueue.main.async {
        self?.emitPlaybackStatus(didJustFinish: false)
      }
    }
  }

  private func findPresenterViewController() -> UIViewController? {
    var responder: UIResponder? = self.next
    while let r = responder {
      if let vc = r as? UIViewController {
        var top = vc
        while let presented = top.presentedViewController, !presented.isBeingDismissed {
          top = presented
        }
        return top
      }
      responder = r.next
    }
    return RCTPresentedViewController()
  }

  private func presentPlayerControllerIfNeeded() {
    guard !hasPresented, !isPresenting, !isDismissedByUser, !isCleanedUp else { return }
    guard window != nil else { return }

    guard let presenter = findPresenterViewController(),
          presenter.view.window != nil,
          !presenter.isBeingPresented,
          !presenter.isBeingDismissed,
          presenter.presentedViewController == nil else {
      presentRetryCount += 1
      NSLog("[OrionNativePlayer] Presenter not ready, retry #\(presentRetryCount)")
      if presentRetryCount < 30 {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { [weak self] in
          self?.presentPlayerControllerIfNeeded()
        }
      }
      return
    }

    if let coordinator = presenter.transitionCoordinator {
      NSLog("[OrionNativePlayer] Waiting for presenter transitionCoordinator")
      coordinator.animate(alongsideTransition: nil) { [weak self] _ in
        self?.presentPlayerControllerIfNeeded()
      }
      return
    }

    let controller = OrionAVPlayerViewController()
    controller.delegate = self
    controller.player = player
    controller.showsPlaybackControls = true
    controller.modalPresentationStyle = .fullScreen
    if #available(tvOS 16.0, *) {
      controller.speeds = [0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0].map { rate in
        AVPlaybackSpeed(rate: rate, localizedName: rate == 1.0 ? "正常" : "\(formatRate(rate))x")
      }
    }
    controller.onWillDismiss = { [weak self] in
      guard let self, !self.isCleanedUp else { return }
      NSLog("[OrionNativePlayer] playerVC dismissed by user")
      self.isDismissedByUser = true
      self.player.pause()
      self.onDismiss?([:])
      self.cleanup()
    }

    isPresenting = true
    playerController = controller
    attachInfoOverlay(to: controller)
    updateTransportMenuItems()
    NSLog("[OrionNativePlayer] Presenting AVPlayerViewController from \(type(of: presenter))")
    presenter.present(controller, animated: true) { [weak self] in
      guard let self else { return }
      self.isPresenting = false
      if controller.presentingViewController != nil {
        self.hasPresented = true
        NSLog("[OrionNativePlayer] Present succeeded")
      } else {
        NSLog("[OrionNativePlayer] Present completion had nil presentingViewController, retrying")
        self.playerController = nil
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) { [weak self] in
          self?.presentPlayerControllerIfNeeded()
        }
      }
    }
  }

  private func formatRate(_ rate: Float) -> String {
    if rate == floor(rate) {
      return String(format: "%.0f", rate)
    }
    return String(format: "%g", rate)
  }

  private func scheduleApplyProps() {
    guard !scheduledApply else { return }
    scheduledApply = true
    DispatchQueue.main.async { [weak self] in
      guard let self, !self.isCleanedUp else { return }
      self.scheduledApply = false
      if self.pendingURLReload {
        self.pendingURLReload = false
        self.loadVideoURLIfNeeded()
      }
      self.updateTransportMenuItems()
    }
  }

  private func scheduleMetadataUpdate() {
    DispatchQueue.main.async { [weak self] in
      guard let self, let item = self.player.currentItem else { return }
      item.externalMetadata = self.buildExternalMetadata()
    }
  }

  private func scheduleMenuAndActionsUpdate() {
    DispatchQueue.main.async { [weak self] in
      guard let self, !self.isCleanedUp else { return }
      self.updateTransportMenuItems()
      self.refreshContextualActions()
    }
  }

  private func loadVideoURLIfNeeded() {
    let urlStr = (url as String).trimmingCharacters(in: .whitespacesAndNewlines)
    guard !urlStr.isEmpty, urlStr != loadedURLString else { return }
    guard let parsedURL = URL(string: urlStr) else {
      onVideoError?(["error": "Invalid video URL"])
      return
    }

    NSLog("[OrionNativePlayer] Loading URL: \(urlStr.prefix(80))")
    loadedURLString = urlStr
    hasAppliedInitialSeek = false
    currentContextActionMode = .none

    if !hasPresented && !isPresenting && window != nil {
      presentPlayerControllerIfNeeded()
    }

    clearItemObservers()

    let asset = AVURLAsset(url: parsedURL)
    let item = AVPlayerItem(asset: asset)
    item.externalMetadata = buildExternalMetadata()

    itemStatusObservation = item.observe(\.status, options: [.new, .initial]) { [weak self] observedItem, _ in
      DispatchQueue.main.async {
        self?.handleItemStatusChange(observedItem)
      }
    }

    itemPlaybackLikelyObservation = item.observe(\.isPlaybackLikelyToKeepUp, options: [.new]) { [weak self] _, _ in
      DispatchQueue.main.async {
        self?.emitPlaybackStatus(didJustFinish: false)
      }
    }

    didPlayToEndObserver = NotificationCenter.default.addObserver(
      forName: .AVPlayerItemDidPlayToEndTime,
      object: item,
      queue: .main
    ) { [weak self] _ in
      self?.emitPlaybackStatus(didJustFinish: true)
    }

    player.replaceCurrentItem(with: item)
    updateTransportMenuItems()
  }

  private func handleItemStatusChange(_ item: AVPlayerItem) {
    guard !isCleanedUp, item === player.currentItem else { return }

    switch item.status {
    case .readyToPlay:
      if !hasAppliedInitialSeek {
        hasAppliedInitialSeek = true
        let initialMs = initialPositionMillis.doubleValue
        let introMs = introEndTimeMillis.doubleValue
        let jumpMs = initialMs > 0 ? initialMs : introMs
        if jumpMs > 0 {
          let target = CMTime(seconds: jumpMs / 1000.0, preferredTimescale: CMTimeScale(NSEC_PER_SEC))
          player.seek(to: target, toleranceBefore: .zero, toleranceAfter: .zero) { [weak self] _ in
            DispatchQueue.main.async {
              self?.startPlaybackWithSavedRate()
            }
          }
        } else {
          startPlaybackWithSavedRate()
        }
      }
      emitPlaybackStatus(didJustFinish: false)
    case .failed:
      let message = item.error?.localizedDescription ?? "Playback failed"
      onVideoError?(["error": message])
    case .unknown:
      break
    @unknown default:
      break
    }
  }

  private func startPlaybackWithSavedRate() {
    guard !isCleanedUp, !isDismissedByUser else { return }
    player.play()
    applyPlaybackRateIfLoaded()
    emitPlaybackStatus(didJustFinish: false)
  }

  private func applyPlaybackRateIfLoaded() {
    guard let item = player.currentItem, item.status == .readyToPlay else { return }
    let rate = playbackRate.floatValue
    if rate > 0 && player.timeControlStatus != .paused {
      lastReportedRate = rate
      player.rate = rate
    }
  }

  private func buildExternalMetadata() -> [AVMetadataItem] {
    var metadata: [AVMetadataItem] = []
    let mainTitle = title as String
    if !mainTitle.isEmpty {
      let item = AVMutableMetadataItem()
      item.identifier = .commonIdentifierTitle
      item.value = mainTitle as NSString
      item.extendedLanguageTag = "und"
      metadata.append(item)
    }
    let sub = subtitle as String
    if !sub.isEmpty {
      let item = AVMutableMetadataItem()
      item.identifier = .commonIdentifierDescription
      item.value = sub as NSString
      item.extendedLanguageTag = "und"
      metadata.append(item)
    }
    return metadata
  }

  private func parseEpisodeTitles() -> [String] {
    var result: [String] = []
    for (index, element) in episodes.enumerated() {
      if let dict = element as? NSDictionary, let title = dict["title"] as? String, !title.isEmpty {
        result.append(title)
      } else {
        result.append("第 \(index + 1) 集")
      }
    }
    return result
  }

  private func parseSources() -> [(source: String, name: String)] {
    var result: [(String, String)] = []
    for element in sources {
      if let dict = element as? NSDictionary,
         let src = dict["source"] as? String {
        let name = (dict["sourceName"] as? String) ?? src
        result.append((src, name))
      }
    }
    return result
  }

  private func updateTransportMenuItems() {
    guard let controller = playerController else { return }

    let episodeTitles = parseEpisodeTitles()
    let currentIdx = currentEpisodeIndex.intValue
    let sourceList = parseSources()
    let activeSource = currentSource as String
    let introMs = introEndTimeMillis.intValue
    let outroMs = outroStartTimeMillis.intValue
    let showingInfo = infoState.showVideoInfo

    var hasher = Hasher()
    hasher.combine(episodeTitles.count)
    hasher.combine(currentIdx)
    hasher.combine(sourceList.map { "\($0.source):\($0.name)" })
    hasher.combine(activeSource)
    hasher.combine(introMs)
    hasher.combine(outroMs)
    hasher.combine(showingInfo)
    let newHash = hasher.finalize()
    if newHash == lastMenuActionHash && !controller.transportBarCustomMenuItems.isEmpty {
      return
    }
    lastMenuActionHash = newHash

    var items: [UIMenuElement] = []

    if episodeTitles.count > 1 {
      if currentIdx > 0 {
        items.append(UIAction(title: "上一集", image: UIImage(systemName: "backward.end.fill")) { [weak self] _ in
          self?.onSelectEpisode?(["index": currentIdx - 1])
        })
      }
      if currentIdx < episodeTitles.count - 1 {
        items.append(UIAction(title: "下一集", image: UIImage(systemName: "forward.end.fill")) { [weak self] _ in
          self?.onSelectEpisode?(["index": currentIdx + 1])
        })
      }
      items.append(UIAction(title: "选集", image: UIImage(systemName: "list.bullet.rectangle")) { [weak self] _ in
        self?.presentEpisodePicker()
      })
    }

    if sourceList.count > 1 {
      let sourceActions = sourceList.enumerated().map { idx, item in
        UIAction(title: item.name, state: item.source == activeSource ? .on : .off) { [weak self] _ in
          self?.onSelectSource?(["index": idx])
        }
      }
      items.append(UIMenu(title: "换源", image: UIImage(systemName: "tv"), children: sourceActions))
    }

    let introAction = UIAction(title: introMs > 0 ? "清除片头 (\(formatTime(Double(introMs) / 1000.0)))" : "设为片头结束",
                               image: UIImage(systemName: "forward.end")) { [weak self] _ in
      guard let self else { return }
      if self.introEndTimeMillis.intValue > 0 {
        self.onClearIntro?([:])
      } else {
        let posMs = max(0, CMTimeGetSeconds(self.player.currentTime()) * 1000.0)
        if posMs.isFinite {
          self.onMarkIntro?(["positionMillis": posMs])
        }
      }
    }

    let outroAction = UIAction(title: outroMs > 0 ? "清除片尾 (\(formatTime(Double(outroMs) / 1000.0)))" : "设为片尾开始",
                               image: UIImage(systemName: "backward.end")) { [weak self] _ in
      guard let self, let duration = self.player.currentItem?.duration else { return }
      if self.outroStartTimeMillis.intValue > 0 {
        self.onClearOutro?([:])
      } else {
        let durSec = CMTimeGetSeconds(duration)
        let posSec = CMTimeGetSeconds(self.player.currentTime())
        if durSec.isFinite && posSec.isFinite && durSec > posSec {
          let outroFromEndMs = max(0, (durSec - posSec) * 1000.0)
          self.onMarkOutro?(["outroFromEndMillis": outroFromEndMs])
        }
      }
    }

    items.append(UIMenu(title: "片头片尾", image: UIImage(systemName: "scissors"), children: [introAction, outroAction]))

    items.append(
      UIAction(
        title: "视频信息",
        image: UIImage(systemName: showingInfo ? "info.circle.fill" : "info.circle"),
        state: showingInfo ? .on : .off
      ) { [weak self] _ in
        guard let self else { return }
        self.infoState.showVideoInfo.toggle()
        self.updateTransportMenuItems()
      }
    )

    controller.transportBarCustomMenuItems = items
  }

  func playerViewController(
    _ playerViewController: AVPlayerViewController,
    willTransitionToVisibilityOfTransportBar visible: Bool,
    with coordinator: AVPlayerViewControllerAnimationCoordinator
  ) {
    DispatchQueue.main.async { [weak self] in
      self?.infoState.transportBarVisible = visible
    }
  }

  private func attachInfoOverlay(to controller: OrionAVPlayerViewController) {
    controller.loadViewIfNeeded()
    guard let container = controller.contentOverlayView else { return }

    let host = UIHostingController(rootView: OrionPlayerOverlayView(state: infoState, player: player))
    host.view.backgroundColor = .clear
    host.view.isUserInteractionEnabled = false
    if #available(tvOS 16.4, *) {
      host.safeAreaRegions = []
    }
    controller.addChild(host)
    host.view.translatesAutoresizingMaskIntoConstraints = false
    container.addSubview(host.view)
    NSLayoutConstraint.activate([
      host.view.leadingAnchor.constraint(equalTo: container.leadingAnchor),
      host.view.trailingAnchor.constraint(equalTo: container.trailingAnchor),
      host.view.topAnchor.constraint(equalTo: container.topAnchor),
      host.view.bottomAnchor.constraint(equalTo: container.bottomAnchor),
    ])
    host.didMove(toParent: controller)
    overlayHostController = host
  }

  private func refreshContextualActions() {
    guard let controller = playerController,
          let item = player.currentItem,
          item.status == .readyToPlay else { return }

    let posSec = CMTimeGetSeconds(player.currentTime())
    let durSec = CMTimeGetSeconds(item.duration)
    guard posSec.isFinite && durSec.isFinite && durSec > 0 else { return }

    let introSec = introEndTimeMillis.doubleValue / 1000.0
    let episodeCount = episodes.count
    let currentIdx = currentEpisodeIndex.intValue

    let targetMode: ContextActionMode
    if introSec > 5 && posSec < introSec - 1 {
      targetMode = .skipIntro
    } else if currentIdx < episodeCount - 1 && (durSec - posSec) <= 45 && (durSec - posSec) > 1 {
      targetMode = .nextEpisode
    } else {
      targetMode = .none
    }

    if targetMode == currentContextActionMode {
      return
    }
    currentContextActionMode = targetMode

    switch targetMode {
    case .skipIntro:
      controller.contextualActions = [
        UIAction(title: "跳过片头", image: UIImage(systemName: "forward.end.fill")) { [weak self] _ in
          guard let self else { return }
          let target = CMTime(seconds: introSec, preferredTimescale: CMTimeScale(NSEC_PER_SEC))
          self.player.seek(to: target, toleranceBefore: .zero, toleranceAfter: .zero)
        }
      ]
    case .nextEpisode:
      controller.contextualActions = [
        UIAction(title: "下一集", image: UIImage(systemName: "forward.end.fill")) { [weak self] _ in
          self?.onSelectEpisode?(["index": currentIdx + 1])
        }
      ]
    case .none:
      controller.contextualActions = []
    }
  }

  private func presentEpisodePicker() {
    guard let controller = playerController, controller.presentedViewController == nil else { return }
    let titles = parseEpisodeTitles()
    let currentIdx = currentEpisodeIndex.intValue

    let picker = OrionEpisodePickerView(
      titles: titles,
      currentIndex: currentIdx,
      onSelect: { [weak self, weak controller] idx in
        controller?.dismiss(animated: true) {
          self?.onSelectEpisode?(["index": idx])
        }
      },
      onClose: { [weak controller] in
        controller?.dismiss(animated: true)
      }
    )

    let host = UIHostingController(rootView: picker)
    host.modalPresentationStyle = .overFullScreen
    host.view.backgroundColor = .clear
    controller.present(host, animated: true)
  }

  private func emitPlaybackStatus(didJustFinish: Bool) {
    guard !isCleanedUp, let item = player.currentItem else { return }
    let isLoaded = item.status == .readyToPlay
    let posSec = CMTimeGetSeconds(player.currentTime())
    let durSec = CMTimeGetSeconds(item.duration)

    let positionMillis = posSec.isFinite && posSec >= 0 ? posSec * 1000.0 : 0
    let durationMillis = durSec.isFinite && durSec > 0 ? durSec * 1000.0 : 0
    let isPlaying = player.timeControlStatus == .playing
    let isBuffering = player.timeControlStatus == .waitingToPlayAtSpecifiedRate

    onPlaybackStatus?([
      "isLoaded": isLoaded,
      "positionMillis": positionMillis,
      "durationMillis": durationMillis,
      "isPlaying": isPlaying,
      "isBuffering": isBuffering,
      "didJustFinish": didJustFinish,
      "rate": player.rate > 0 ? player.rate : playbackRate.floatValue,
    ])
  }

  private func formatTime(_ seconds: Double) -> String {
    guard seconds.isFinite && seconds >= 0 else { return "00:00" }
    let total = Int(seconds)
    let mins = total / 60
    let secs = total % 60
    return String(format: "%02d:%02d", mins, secs)
  }

  private func clearItemObservers() {
    itemStatusObservation?.invalidate()
    itemStatusObservation = nil
    itemPlaybackLikelyObservation?.invalidate()
    itemPlaybackLikelyObservation = nil
    if let token = didPlayToEndObserver {
      NotificationCenter.default.removeObserver(token)
      didPlayToEndObserver = nil
    }
  }

  private func cleanup() {
    guard !isCleanedUp else { return }
    isCleanedUp = true

    if let token = timeObserverToken {
      player.removeTimeObserver(token)
      timeObserverToken = nil
    }
    playerRateObservation?.invalidate()
    playerRateObservation = nil
    playerTimeControlObservation?.invalidate()
    playerTimeControlObservation = nil
    clearItemObservers()

    player.pause()
    player.replaceCurrentItem(with: nil)

    if let host = overlayHostController {
      host.willMove(toParent: nil)
      host.view.removeFromSuperview()
      host.removeFromParent()
      overlayHostController = nil
    }

    if let controller = playerController, controller.presentingViewController != nil && !isDismissedByUser {
      controller.dismiss(animated: false)
    }
    playerController = nil
  }
}

private struct OrionEpisodePickerView: View {
  let titles: [String]
  let currentIndex: Int
  let onSelect: (Int) -> Void
  let onClose: () -> Void

  @FocusState private var focusedIndex: Int?

  var body: some View {
    VStack(alignment: .leading, spacing: 24) {
      HStack {
        Text("选集")
          .font(.title2.bold())
        Spacer()
        Text("共 \(titles.count) 集")
          .font(.callout)
          .foregroundStyle(.secondary)
      }

      ScrollViewReader { scroll in
        ScrollView {
          LazyVGrid(columns: [GridItem(.adaptive(minimum: 205), spacing: 18)], spacing: 18) {
            ForEach(titles.indices, id: \.self) { index in
              let isSelected = index == currentIndex
              Button {
                onSelect(index)
              } label: {
                Label(titles[index], systemImage: isSelected ? "checkmark" : "play.fill")
                  .font(.system(size: 25, weight: .medium))
                  .lineLimit(2)
                  .frame(maxWidth: .infinity, minHeight: 72)
              }
              .buttonStyle(OrionEpisodeButtonStyle(selected: isSelected))
              .focused($focusedIndex, equals: index)
              .id(index)
            }
          }
          .padding(12)
        }
        .onAppear {
          let target = max(0, min(currentIndex, max(0, titles.count - 1)))
          scroll.scrollTo(target, anchor: .center)
          DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) {
            focusedIndex = target
          }
        }
      }
    }
    .padding(34)
    .frame(maxWidth: 1180, maxHeight: 520)
    .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
    .padding(.bottom, 44)
    .background(Color.black.opacity(0.4))
    .onExitCommand(perform: onClose)
  }
}

private struct OrionEpisodeButtonStyle: ButtonStyle {
  let selected: Bool
  @Environment(\.isFocused) private var isFocused

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .padding(.horizontal, 16)
      .foregroundStyle(isFocused || selected ? Color.white : Color.primary)
      .background(
        RoundedRectangle(cornerRadius: 12, style: .continuous)
          .fill(
            isFocused
              ? Color(red: 0.0, green: 0.73, blue: 0.37)
              : selected
                ? Color(red: 0.0, green: 0.73, blue: 0.37).opacity(0.45)
                : Color.white.opacity(0.14)
          )
      )
      .overlay(
        RoundedRectangle(cornerRadius: 12, style: .continuous)
          .strokeBorder(isFocused ? Color.white : Color.clear, lineWidth: 2)
      )
      .scaleEffect(configuration.isPressed ? 0.96 : (isFocused ? 1.04 : 1.0))
      .animation(.easeOut(duration: 0.14), value: isFocused)
  }
}

private struct OrionPlaybackInfo: Equatable {
  var width = 0
  var height = 0
  var frameRate: Double?
  var videoCodec: UInt32?
  var transferFunction: String?
  var dolbyVisionProfile: Int?
  var hardwareDecoding: Bool?
  var audioCodec: UInt32?
  var sampleRate: Double?
  var channels: Int?
  var bitrate: Double?
  var downloadBytesPerSec: Double?
  var fileSize: Int64?

  var videoLine: String? {
    var parts: [String] = []
    var codec = videoCodec.map(Self.videoName)
    if let dolbyVisionProfile, let name = codec {
      codec = name.hasPrefix("Dolby Vision")
        ? name.replacingOccurrences(of: "Dolby Vision", with: "Dolby Vision \(dolbyVisionProfile)")
        : "Dolby Vision \(dolbyVisionProfile) (\(name))"
    }
    if let codec { parts.append(codec) }
    if width > 0, height > 0 { parts.append("\(width)×\(height)") }
    if let frameRate, frameRate.isFinite, frameRate > 0 {
      parts.append(Self.number(frameRate, digits: 2) + " fps")
    }
    if codec?.hasPrefix("Dolby Vision") != true,
       let range = transferFunction.flatMap(Self.dynamicRange) {
      parts.append(range)
    }
    return parts.isEmpty ? nil : parts.joined(separator: " · ")
  }

  var audioLine: String? {
    var parts: [String] = []
    if let audioCodec { parts.append(Self.audioName(audioCodec)) }
    if let sampleRate, sampleRate.isFinite, sampleRate > 0 {
      parts.append(Self.number(sampleRate / 1000.0, digits: 1) + " kHz")
    }
    if let channels, channels > 0 { parts.append(Self.layout(channels)) }
    return parts.isEmpty ? nil : parts.joined(separator: " · ")
  }

  var networkLine: String? {
    var parts: [String] = []
    if let bitrate, bitrate.isFinite, bitrate > 0 {
      parts.append("码率 \(Self.bits(bitrate))")
    }
    if let downloadBytesPerSec, downloadBytesPerSec.isFinite, downloadBytesPerSec >= 0,
       bitrate != nil || downloadBytesPerSec > 0 {
      parts.append("下载 \(Self.bytes(downloadBytesPerSec))")
    }
    return parts.isEmpty ? nil : parts.joined(separator: " · ")
  }

  var fileLine: String? {
    guard let fileSize, fileSize > 0 else { return nil }
    return "文件大小 \(Self.fileBytes(fileSize, spaced: true))"
  }

  var tags: [String] {
    var result: [String] = []
    if let hardwareDecoding, videoCodec != nil {
      result.append(hardwareDecoding ? "HW" : "SW")
    }
    let code = videoCodec.map(Self.fourCC)
    if let dolbyVisionProfile {
      result.append("DV P\(dolbyVisionProfile)")
    } else if let code, Self.dolbyVision.contains(code) {
      result.append("DV")
    } else if let range = transferFunction.flatMap(Self.dynamicRange) {
      result.append(range)
    }
    if let code, let short = Self.shortVideoName(code) {
      result.append(short)
    }
    if let size = Self.sizeName(width: width, height: height) {
      result.append(size)
    }
    if let frameRate, frameRate.isFinite, frameRate > 0 {
      result.append("\(Int(frameRate.rounded()))FPS")
    }
    if let bitrate, bitrate.isFinite, bitrate > 0 {
      result.append(Self.shortBits(bitrate))
    }
    if let fileSize, fileSize > 0 {
      result.append(Self.fileBytes(fileSize, spaced: false))
    }
    return result
  }

  static func dolbyVisionProfile(config: Data) -> Int? {
    let bytes = [UInt8](config)
    guard bytes.count >= 4 else { return nil }
    return Int(bytes[2] >> 1)
  }

  private static let dolbyVision: Set<String> = ["dvh1", "dvhe", "dva1", "dvav", "dav1"]

  private static func shortVideoName(_ code: String) -> String? {
    switch code {
    case "avc1", "avc3", "dva1", "dvav": return "H264"
    case "hvc1", "hev1", "dvh1", "dvhe": return "H265"
    case "av01", "dav1": return "AV1"
    case "vp08": return "VP8"
    case "vp09": return "VP9"
    case "mp4v": return "MPEG4"
    case "mp2v", "mpg2": return "MPEG2"
    case "apcn", "apch", "apcs", "apco", "ap4h", "ap4x": return "ProRes"
    default: return code.hasPrefix("0x") ? nil : code.trimmingCharacters(in: .whitespaces).uppercased()
    }
  }

  private static func sizeName(width: Int, height: Int) -> String? {
    guard width > 0, height > 0 else { return nil }
    let long = max(width, height)
    let short = min(width, height)
    if long >= 3200 || short >= 2000 { return "4K" }
    if long >= 2300 || short >= 1300 { return "2K" }
    if long >= 1700 || short >= 1000 { return "1080P" }
    if long >= 1100 || short >= 700 { return "720P" }
    return "\(short)P"
  }

  private static func videoName(_ code: UInt32) -> String {
    switch fourCC(code) {
    case "avc1", "avc3": return "H.264"
    case "hvc1", "hev1": return "HEVC"
    case "dvh1", "dvhe": return "Dolby Vision (HEVC)"
    case "dva1", "dvav": return "Dolby Vision (H.264)"
    case "dav1": return "Dolby Vision (AV1)"
    case "av01": return "AV1"
    case "vp08": return "VP8"
    case "vp09": return "VP9"
    case "mp4v": return "MPEG-4"
    case "mp2v", "mpg2": return "MPEG-2"
    case "apcn", "apch", "apcs", "apco", "ap4h", "ap4x": return "ProRes"
    case let other:
      return other.hasPrefix("0x") ? other : other.trimmingCharacters(in: .whitespaces).uppercased()
    }
  }

  private static func audioName(_ code: UInt32) -> String {
    switch fourCC(code) {
    case "aac ", "mp4a": return "AAC"
    case "aach": return "HE-AAC"
    case "aacp": return "HE-AAC v2"
    case "aacl": return "AAC-LD"
    case "aace": return "AAC-ELD"
    case "ac-3": return "Dolby Digital"
    case "ec-3": return "Dolby Digital Plus"
    case "ac-4": return "Dolby AC-4"
    case ".mp3": return "MP3"
    case ".mp2": return "MP2"
    case "alac": return "ALAC"
    case "flac", "fLaC": return "FLAC"
    case "opus": return "Opus"
    case "lpcm": return "PCM"
    case let other:
      return other.hasPrefix("0x") ? other : other.trimmingCharacters(in: CharacterSet(charactersIn: " .")).uppercased()
    }
  }

  private static func dynamicRange(_ transferFunction: String) -> String? {
    switch transferFunction {
    case "SMPTE_ST_2084_PQ": return "HDR10"
    case "ITU_R_2100_HLG": return "HLG"
    default: return nil
    }
  }

  private static func layout(_ channels: Int) -> String {
    switch channels {
    case 1: return "1.0"
    case 2: return "2.0"
    case 6: return "5.1"
    case 8: return "7.1"
    default: return "\(channels) ch"
    }
  }

  private static func fileBytes(_ bytes: Int64, spaced: Bool) -> String {
    let value = Double(bytes)
    let (amount, unit) = value >= 1e9 ? (value / 1e9, "GB") : value >= 1e6 ? (value / 1e6, "MB") : (value / 1e3, "KB")
    return number(amount, digits: unit == "GB" && amount < 100 ? 1 : 0) + (spaced ? " " : "") + unit
  }

  private static func shortBits(_ perSecond: Double) -> String {
    if perSecond < 1_000_000 { return "\(Int((perSecond / 1000).rounded()))Kbps" }
    return number(perSecond / 1_000_000, digits: perSecond < 10_000_000 ? 1 : 0) + "Mbps"
  }

  private static func bits(_ perSecond: Double) -> String {
    if perSecond < 1_000_000 { return "\(Int((perSecond / 1000).rounded())) kb/s" }
    return number(perSecond / 1_000_000, digits: perSecond < 100_000_000 ? 1 : 0) + " Mb/s"
  }

  private static func bytes(_ perSecond: Double) -> String {
    if perSecond < 1_000_000 { return "\(Int((perSecond / 1000).rounded())) KB/s" }
    return number(perSecond / 1_000_000, digits: perSecond < 100_000_000 ? 1 : 0) + " MB/s"
  }

  private static func number(_ value: Double, digits: Int) -> String {
    var text = String(format: "%.\(digits)f", locale: Locale(identifier: "en_US_POSIX"), value)
    if text.contains(".") {
      while text.hasSuffix("0") { text.removeLast() }
      if text.hasSuffix(".") { text.removeLast() }
    }
    return text
  }

  private static func fourCC(_ code: UInt32) -> String {
    let bytes = [24, 16, 8, 0].map { UInt8((code >> UInt32($0)) & 0xFF) }
    guard bytes.allSatisfy({ (32..<127).contains($0) }) else { return String(format: "0x%08X", code) }
    return String(decoding: bytes, as: UTF8.self)
  }
}

@MainActor
private final class OrionPlaybackInfoState: ObservableObject {
  private static let showInfoKey = "orion_show_video_info"

  @Published var info = OrionPlaybackInfo()
  @Published var transportBarVisible = false
  @Published var showVideoInfo: Bool {
    didSet {
      UserDefaults.standard.set(showVideoInfo, forKey: Self.showInfoKey)
    }
  }

  private struct TrackFormat {
    var codec: UInt32?
    var transferFunction: String?
    var dolbyVisionProfile: Int?
    var width = 0
    var height = 0
    var frameRate: Double?
    var sampleRate: Double?
    var channels: Int?
    var dataRate: Double?
  }

  private var knownTracks: [(track: AVAssetTrack, format: TrackFormat)] = []
  private var hardwareCache: [UInt32: Bool] = [:]
  private var sizedURL: (url: URL, bytes: Int64?)?
  private var sizingTask: Task<Void, Never>?

  init() {
    self.showVideoInfo = UserDefaults.standard.bool(forKey: Self.showInfoKey)
  }

  func refresh(for player: AVPlayer) async {
    guard let item = player.currentItem else {
      if info != OrionPlaybackInfo() { info = OrionPlaybackInfo() }
      return
    }

    let enabledTracks = item.tracks.filter(\.isEnabled)
    let videoTrack = enabledTracks.first { $0.assetTrack?.mediaType == .video }
    let audioTrack = enabledTracks.first { $0.assetTrack?.mediaType == .audio }
    let picture = await describeTrack(videoTrack?.assetTrack)
    let sound = await describeTrack(audioTrack?.assetTrack)
    guard !Task.isCancelled, player.currentItem === item else { return }

    var next = OrionPlaybackInfo()
    let size = item.presentationSize
    next.width = Int(size.width.rounded())
    next.height = Int(size.height.rounded())
    if next.width == 0 || next.height == 0 {
      next.width = picture?.width ?? 0
      next.height = picture?.height ?? 0
    }
    next.videoCodec = picture?.codec
    next.transferFunction = picture?.transferFunction
    next.dolbyVisionProfile = picture?.dolbyVisionProfile
    next.hardwareDecoding = picture?.codec.map(decodesInHardware)

    let measuredFPS = Double(videoTrack?.currentVideoFrameRate ?? 0)
    let declaredFPS = picture?.frameRate.flatMap { $0 >= 5 ? $0 : nil }
    next.frameRate = declaredFPS ?? (measuredFPS > 0 ? measuredFPS : nil)

    next.audioCodec = sound?.codec
    next.sampleRate = sound?.sampleRate
    next.channels = sound?.channels

    let logEvent = item.accessLog()?.events.last
    let declaredRate = (picture?.dataRate ?? 0) + (sound?.dataRate ?? 0)
    let indicated = logEvent?.indicatedBitrate ?? 0
    next.bitrate = indicated > 0 ? indicated : (declaredRate > 0 ? declaredRate : nil)

    if let observed = logEvent?.observedBitrate, observed.isFinite, observed > 0 {
      next.downloadBytesPerSec = observed / 8.0
    } else if let event = logEvent, event.numberOfBytesTransferred > 0, event.transferDuration > 0 {
      next.downloadBytesPerSec = Double(event.numberOfBytesTransferred) / event.transferDuration
    }

    if let asset = item.asset as? AVURLAsset {
      next.fileSize = resolveFileSize(for: asset.url)
    }

    if next != info {
      info = next
    }
  }

  private func describeTrack(_ track: AVAssetTrack?) async -> TrackFormat? {
    guard let track else { return nil }
    if let hit = knownTracks.first(where: { $0.track === track }) {
      return hit.format
    }

    let descriptions: [CMFormatDescription]
    let nominalFPS: Float
    let estimatedRate: Float

    if #available(tvOS 16.0, *) {
      guard let loaded = try? await track.load(.formatDescriptions, .nominalFrameRate, .estimatedDataRate) else {
        return nil
      }
      descriptions = loaded.0
      nominalFPS = loaded.1
      estimatedRate = loaded.2
    } else {
      descriptions = (track.formatDescriptions as? [CMFormatDescription]) ?? []
      nominalFPS = track.nominalFrameRate
      estimatedRate = track.estimatedDataRate
    }

    var format = TrackFormat()
    if let description = descriptions.first {
      format.codec = CMFormatDescriptionGetMediaSubType(description)
      format.transferFunction = CMFormatDescriptionGetExtension(
        description,
        extensionKey: kCMFormatDescriptionExtension_TransferFunction
      ) as? String

      if let atoms = CMFormatDescriptionGetExtension(
        description,
        extensionKey: kCMFormatDescriptionExtension_SampleDescriptionExtensionAtoms
      ) as? [String: Any] {
        let box = ["dvcC", "dvvC", "dvwC"].lazy.compactMap { atoms[$0] }.first
        let config = box as? Data ?? (box as? [Data])?.first
        format.dolbyVisionProfile = config.flatMap(OrionPlaybackInfo.dolbyVisionProfile(config:))
      }

      if CMFormatDescriptionGetMediaType(description) == kCMMediaType_Video {
        let dimensions = CMVideoFormatDescriptionGetDimensions(description)
        format.width = Int(dimensions.width)
        format.height = Int(dimensions.height)
      }

      if let stream = CMAudioFormatDescriptionGetStreamBasicDescription(description)?.pointee {
        format.sampleRate = stream.mSampleRate > 0 ? stream.mSampleRate : nil
        format.channels = stream.mChannelsPerFrame > 0 ? Int(stream.mChannelsPerFrame) : nil
      }
    }

    format.frameRate = nominalFPS > 0 ? Double(nominalFPS) : nil
    format.dataRate = estimatedRate > 0 ? Double(estimatedRate) : nil
    knownTracks = Array(([(track, format)] + knownTracks).prefix(4))
    return format
  }

  private func decodesInHardware(_ code: UInt32) -> Bool {
    if let cached = hardwareCache[code] { return cached }
    let base: CMVideoCodecType
    switch code {
    case 0x6476_6831, 0x6476_6865, 0x6865_7631: base = kCMVideoCodecType_HEVC
    case 0x6476_6131, 0x6476_6176, 0x6176_6333: base = kCMVideoCodecType_H264
    case 0x6461_7631: base = 0x6176_3031
    default: base = code
    }
    let supported = VTIsHardwareDecodeSupported(base)
    hardwareCache[code] = supported
    return supported
  }

  private func resolveFileSize(for url: URL) -> Int64? {
    if let sizedURL, sizedURL.url == url { return sizedURL.bytes }
    sizingTask?.cancel()

    if url.isFileURL,
       let attrs = try? FileManager.default.attributesOfItem(atPath: url.path),
       let size = (attrs[.size] as? NSNumber)?.int64Value, size > 0 {
      sizedURL = (url, size)
      return size
    }

    sizedURL = (url, nil)
    let lowerPath = url.path.lowercased()
    guard let scheme = url.scheme?.lowercased(),
          scheme == "http" || scheme == "https",
          !lowerPath.hasSuffix(".m3u8") else {
      return nil
    }

    sizingTask = Task { [weak self] in
      var request = URLRequest(url: url)
      request.httpMethod = "HEAD"
      request.timeoutInterval = 8
      guard let (_, response) = try? await URLSession.shared.data(for: request),
            let http = response as? HTTPURLResponse,
            http.expectedContentLength > 0 else {
        return
      }
      await MainActor.run {
        guard let self, !Task.isCancelled, self.sizedURL?.url == url else { return }
        self.sizedURL = (url, http.expectedContentLength)
      }
    }
    return nil
  }
}

private struct OrionPlayerOverlayView: View {
  @ObservedObject var state: OrionPlaybackInfoState
  let player: AVPlayer

  var body: some View {
    let active = state.transportBarVisible || state.showVideoInfo
    ZStack {
      if state.showVideoInfo {
        OrionPlaybackInfoPanel(info: state.info)
          .padding(.top, 60)
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
          .transition(.opacity)
      }

      if state.transportBarVisible && !state.info.tags.isEmpty {
        OrionPlaybackTagsRow(tags: state.info.tags)
          .padding(.bottom, 296)
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomTrailing)
          .transition(.opacity)
      }
    }
    .padding(.horizontal, 80)
    .animation(.easeInOut(duration: 0.25), value: state.transportBarVisible)
    .animation(.easeInOut(duration: 0.25), value: state.showVideoInfo)
    .allowsHitTesting(false)
    .task(id: active) {
      while active && !Task.isCancelled {
        await state.refresh(for: player)
        try? await Task.sleep(nanoseconds: 1_000_000_000)
      }
    }
  }
}

private struct OrionPlaybackInfoPanel: View {
  let info: OrionPlaybackInfo

  private struct Row: Identifiable {
    let id: String
    let text: String
  }

  var body: some View {
    let rows = [
      Row(id: "film", text: info.videoLine ?? ""),
      Row(id: "waveform", text: info.audioLine ?? ""),
      Row(id: "speedometer", text: info.networkLine ?? ""),
      Row(id: "doc", text: info.fileLine ?? ""),
    ].filter { !$0.text.isEmpty }

    VStack(alignment: .leading, spacing: 6) {
      ForEach(rows) { row in
        HStack(spacing: 15) {
          Image(systemName: row.id)
            .foregroundStyle(.white.opacity(0.55))
            .frame(width: 28)
          Text(row.text)
            .lineLimit(1)
        }
      }
    }
    .font(.system(size: 21, weight: .medium))
    .monospacedDigit()
    .foregroundStyle(.white.opacity(0.92))
    .padding(.horizontal, 18)
    .padding(.vertical, 14)
    .background(.black.opacity(0.55), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    .overlay {
      RoundedRectangle(cornerRadius: 18, style: .continuous)
        .strokeBorder(.white.opacity(0.14), lineWidth: 1)
    }
    .opacity(rows.isEmpty ? 0 : 1)
    .environment(\.colorScheme, .dark)
  }
}

private struct OrionPlaybackTagsRow: View {
  let tags: [String]

  var body: some View {
    HStack(spacing: 22) {
      ForEach(tags, id: \.self) { tag in
        Text(tag)
          .shadow(color: .black.opacity(0.6), radius: 3)
      }
    }
    .font(.system(size: 24, weight: .semibold))
    .monospacedDigit()
    .foregroundStyle(.white)
    .lineLimit(1)
  }
}
