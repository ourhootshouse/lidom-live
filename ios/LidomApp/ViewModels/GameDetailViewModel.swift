import Foundation

@MainActor
final class GameDetailViewModel: ObservableObject {
    enum Tab: String, CaseIterable, Identifiable, Hashable {
        case boxScore
        case plays
        case comments
        case matchup
        var id: String { rawValue }
        var title: String {
            switch self {
            case .boxScore: return L10n.boxScore
            case .plays: return L10n.playByPlay
            case .comments: return L10n.commentsTab
            case .matchup: return L10n.info
            }
        }
    }

    @Published var detail: GameDetail?
    @Published var tab: Tab = .boxScore
    @Published var boxTeamIsHome = false
    @Published var isLoading = false
    @Published var errorMessage: String?

    @Published var comments: [GameComment] = []
    @Published var isLoadingComments = false
    @Published var isPostingComment = false
    @Published var commentError: String?

    let gamePk: Int
    private let api: APIClient

    init(gamePk: Int, api: APIClient) {
        self.gamePk = gamePk
        self.api = api
    }

    func load(preferences: PreferencesStore) async {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isLoading = true
        errorMessage = nil
        do {
            detail = try await api.game(gamePk: gamePk)
        } catch {
            errorMessage = LocalizedErrors.message(for: error)
            if detail == nil { detail = MockData.gameDetail }
        }
        isLoading = false
        await loadComments(preferences: preferences)
    }

    /// Background refresh for live games: updates score, linescore, count, bases, plays and box
    /// without toggling the loading state, reloading comments, or replacing data on failure.
    @discardableResult
    func refreshLive(preferences: PreferencesStore) async -> Bool {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        do {
            let fresh = try await api.game(gamePk: gamePk)
            guard !Task.isCancelled else { return false }
            if errorMessage != nil { errorMessage = nil }
            guard fresh != detail else { return false }
            detail = fresh
            return true
        } catch {
            // Keep showing the last good data; the next tick tries again.
            return false
        }
    }

    func loadComments(preferences: PreferencesStore) async {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isLoadingComments = true
        commentError = nil
        do {
            let res = try await api.comments(gamePk: gamePk, limit: 50)
            comments = res.comments
        } catch {
            commentError = LocalizedErrors.message(for: error)
        }
        isLoadingComments = false
    }

    func postComment(body: String, preferences: PreferencesStore) async -> Bool {
        let trimmedBody = body.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedBody.isEmpty else { return false }
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isPostingComment = true
        commentError = nil
        do {
            let created = try await api.postComment(
                gamePk: gamePk,
                teamId: preferences.favoriteTeamId,
                body: trimmedBody
            )
            comments.insert(created, at: 0)
            isPostingComment = false
            return true
        } catch {
            commentError = LocalizedErrors.message(for: error)
            isPostingComment = false
            return false
        }
    }

    func reportComment(commentId: Int, preferences: PreferencesStore) async -> Bool {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        commentError = nil
        do {
            _ = try await api.reportComment(gamePk: gamePk, commentId: commentId)
            comments.removeAll { $0.id == commentId }
            return true
        } catch {
            commentError = LocalizedErrors.message(for: error)
            return false
        }
    }

    func toggleReaction(commentId: Int, emoji: String, preferences: PreferencesStore) async {
        guard let idx = comments.firstIndex(where: { $0.id == commentId }) else { return }
        let previous = comments[idx]
        var updated = previous
        if let existingIdx = updated.viewerReactions.firstIndex(of: emoji) {
            updated.viewerReactions.remove(at: existingIdx)
            let nextCount = (updated.reactions[emoji] ?? 1) - 1
            if nextCount > 0 { updated.reactions[emoji] = nextCount }
            else { updated.reactions.removeValue(forKey: emoji) }
        } else {
            updated.viewerReactions.append(emoji)
            updated.reactions[emoji] = (updated.reactions[emoji] ?? 0) + 1
        }
        comments[idx] = updated
        commentError = nil

        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        do {
            let res = try await api.toggleCommentReaction(gamePk: gamePk, commentId: commentId, emoji: emoji)
            if let currentIdx = comments.firstIndex(where: { $0.id == commentId }) {
                comments[currentIdx].reactions = res.reactions
                comments[currentIdx].viewerReactions = res.viewerReactions
            }
        } catch {
            if let currentIdx = comments.firstIndex(where: { $0.id == commentId }) {
                comments[currentIdx] = previous
            }
            commentError = LocalizedErrors.message(for: error)
        }
    }
}
