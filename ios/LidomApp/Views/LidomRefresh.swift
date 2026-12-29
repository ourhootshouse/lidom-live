import SwiftUI
import UIKit

private struct LidomTabActiveKey: EnvironmentKey {
    static let defaultValue = true
}

extension EnvironmentValues {
    var lidomTabActive: Bool {
        get { self[LidomTabActiveKey.self] }
        set { self[LidomTabActiveKey.self] = newValue }
    }
}

func isLidomRefreshCancellation(_ error: Error) -> Bool {
    if error is CancellationError { return true }
    if let urlError = error as? URLError, urlError.code == .cancelled { return true }
    return false
}

@MainActor
private struct LidomRefreshModifier: ViewModifier {
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.lidomTabActive) private var isSelected
    @State private var visible = false

    let prepare: @MainActor () -> Bool
    let load: @MainActor () async -> Void
    let periodic: (@MainActor () async -> Void)?
    let interval: UInt64?

    func body(content: Content) -> some View {
        content
            .scrollBounceBehavior(.always, axes: .vertical)
            .refreshable {
                await load()
            }
            .onAppear { visible = true }
            .onDisappear { visible = false }
            .task(id: isSelected) {
                guard isSelected, !Task.isCancelled else { return }
                if !prepare() {
                    await load()
                }
                guard let interval else { return }
                while !Task.isCancelled {
                    do {
                        try await Task.sleep(nanoseconds: interval * 1_000_000_000)
                    } catch {
                        return
                    }
                    guard !Task.isCancelled else { return }
                    // The app may be suspended; use the current application state
                    // rather than the scene value captured when this task started.
                    guard UIApplication.shared.applicationState == .active else { continue }
                    if let periodic {
                        await periodic()
                    } else {
                        await load()
                    }
                }
            }
            .onChange(of: scenePhase) { _, phase in
                guard phase == .active, visible, isSelected else { return }
                Task { @MainActor in
                    await load()
                }
            }
    }
}

extension View {
    @MainActor
    func lidomRefresh(
        every interval: UInt64? = 60,
        prepare: @escaping @MainActor () -> Bool = { false },
        periodic: (@MainActor () async -> Void)? = nil,
        load: @escaping @MainActor () async -> Void
    ) -> some View {
        modifier(LidomRefreshModifier(prepare: prepare, load: load, periodic: periodic, interval: interval))
    }
}
