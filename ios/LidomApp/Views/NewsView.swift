import SafariServices
import SwiftUI

private struct SafariArticleURL: Identifiable {
    let id = UUID()
    let url: URL
}

private struct NewsSafariSheetView: UIViewControllerRepresentable {
    let url: URL

    func makeUIViewController(context: Context) -> SFSafariViewController {
        let vc = SFSafariViewController(url: url)
        vc.preferredControlTintColor = UIColor(red: 0.96, green: 0.72, blue: 0.0, alpha: 1.0)
        return vc
    }

    func updateUIViewController(_ uiViewController: SFSafariViewController, context: Context) {}
}

struct NewsView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @StateObject private var model: NewsViewModel
    @State private var selectedArticle: SafariArticleURL? = nil

    private let gold = Color(hex: "#F5B700")
    private let teamsById: [Int: Team] = Dictionary(uniqueKeysWithValues: MockData.teams.map { ($0.id, $0) })

    init(api: APIClient) {
        _model = StateObject(wrappedValue: NewsViewModel(api: api))
    }

    private var orderedTeams: [Team] {
        guard let favId = preferences.favoriteTeamId,
              let fav = MockData.teams.first(where: { $0.id == favId }) else {
            return MockData.teams
        }
        return [fav] + MockData.teams.filter { $0.id != favId }
    }

    private var isTeamSelected: Bool {
        if case .team = model.teamFilter { return true }
        return false
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    header
                    teamChipRow

                    if isTeamSelected {
                        includeLeagueToggle
                    }

                    categoryControl

                    if let errorMessage = model.errorMessage {
                        errorBanner(errorMessage)
                    }

                    if model.isLoading && model.items.isEmpty {
                        VStack(spacing: 12) {
                            ScoreCardSkeleton()
                            ScoreCardSkeleton()
                            ScoreCardSkeleton()
                        }
                    } else if !model.isLoading && model.errorMessage == nil && model.items.isEmpty {
                        emptyBox
                    } else {
                        LazyVStack(spacing: 12) {
                            ForEach(model.items) { item in
                                if item.kind == "transaction" {
                                    transactionRow(item)
                                } else {
                                    articleCard(item)
                                }
                            }
                            if model.nextCursor != nil {
                                loadMoreButton
                            }
                        }
                    }
                }
                .padding(.horizontal, 16)
                .padding(.top, 8)
                .padding(.bottom, 24)
            }
            .lidomRefresh(
                prepare: {
                    if let pending = preferences.pendingNewsTeamId {
                        preferences.pendingNewsTeamId = nil
                        if model.teamFilter != .team(pending) {
                            model.teamFilter = .team(pending)
                            // The filter change handler performs the fetch.
                            return true
                        }
                    }
                    return false
                },
                periodic: {
                    await model.refreshPeriodically(preferences: preferences)
                },
                load: {
                    await model.load(preferences: preferences, reset: true)
                }
            )
            .lidomScreenBackground()
            .toolbar(.hidden, for: .navigationBar)
            .onChange(of: preferences.pendingNewsTeamId) { _, teamId in
                guard let teamId else { return }
                model.teamFilter = .team(teamId)
                preferences.pendingNewsTeamId = nil
            }
            .onChange(of: model.teamFilter) { _, _ in
                Task { await model.load(preferences: preferences, reset: true) }
            }
            .onChange(of: model.includeLeague) { _, _ in
                Task { await model.load(preferences: preferences, reset: true) }
            }
            .onChange(of: model.category) { _, _ in
                Task { await model.load(preferences: preferences, reset: true) }
            }
            .sheet(item: $selectedArticle) { item in
                if NewsContent.isWebURL(item.url) {
                    NewsSafariSheetView(url: item.url)
                        .ignoresSafeArea()
                }
            }
        }
    }

    private var header: some View {
        HStack(alignment: .center, spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                Text(L10n.newsTitle)
                    .font(.largeTitle.weight(.heavy))
                    .foregroundStyle(LidomTheme.text)
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
                Text(L10n.newsSubtitle)
                    .font(.subheadline)
                    .foregroundStyle(LidomTheme.muted)
                    .lineLimit(1)
            }
            Spacer(minLength: 8)
            Button {
                preferences.openSettingsRequest += 1
            } label: {
                Image(systemName: "gearshape.fill")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(LidomTheme.muted)
                    .frame(width: 36, height: 36)
                    .background(LidomTheme.card, in: Circle())
                    .overlay(Circle().stroke(LidomTheme.hairline, lineWidth: 1))
            }
            .accessibilityLabel(L10n.tabSettings)
        }
    }

    private var teamChipRow: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                chipButton(active: model.teamFilter == .all) {
                    model.teamFilter = .all
                } label: {
                    Text(L10n.newsAll)
                }

                chipButton(active: model.teamFilter == .league) {
                    model.teamFilter = .league
                } label: {
                    HStack(spacing: 6) {
                        Circle().fill(gold).frame(width: 7, height: 7)
                        Text(L10n.newsLeague)
                    }
                }

                ForEach(orderedTeams) { team in
                    chipButton(active: model.teamFilter == .team(team.id)) {
                        model.teamFilter = .team(team.id)
                    } label: {
                        HStack(spacing: 6) {
                            TeamCrest(abbreviation: team.abbreviation, teamId: team.id, colorHex: team.primaryColor, size: 18)
                            Text(team.abbreviation)
                        }
                    }
                }
            }
            .padding(.vertical, 2)
        }
    }

    private func chipButton<Label: View>(
        active: Bool,
        action: @escaping () -> Void,
        @ViewBuilder label: () -> Label
    ) -> some View {
        Button(action: action) {
            label()
                .font(.caption.weight(.bold))
                .foregroundStyle(active ? gold : LidomTheme.muted)
                .padding(.horizontal, 12)
                .padding(.vertical, 8)
                .background(active ? gold.opacity(0.18) : LidomTheme.card, in: Capsule())
                .overlay(
                    Capsule()
                        .stroke(active ? gold : LidomTheme.hairline, lineWidth: 1)
                )
        }
        .buttonStyle(.plain)
    }

    private var includeLeagueToggle: some View {
        Toggle(isOn: $model.includeLeague) {
            Text(L10n.newsIncludeLeague)
                .font(.subheadline.weight(.medium))
                .foregroundStyle(LidomTheme.text)
        }
        .tint(gold)
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
        .lidomCard(radius: 14)
    }

    private var categoryControl: some View {
        HStack(spacing: 6) {
            ForEach(NewsCategoryFilter.allCases, id: \.self) { cat in
                let active = model.category == cat
                Button {
                    model.category = cat
                } label: {
                    Text(cat.title)
                        .font(.caption.weight(.bold))
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 9)
                        .padding(.horizontal, 6)
                        .background(active ? LidomTheme.cardAlt : Color.clear, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                        .foregroundStyle(active ? gold : LidomTheme.muted)
                }
                .buttonStyle(.plain)
            }
        }
        .padding(4)
        .lidomCard(radius: 14)
    }

    private func categoryPill(_ cat: String) -> (String, Color)? {
        switch cat {
        case "trade": return (L10n.newsBadgeTrade, gold)
        case "roster": return (L10n.newsBadgeRoster, LidomTheme.positive)
        case "front_office": return (L10n.newsBadgeFrontOffice, LidomTheme.warning)
        default: return nil
        }
    }

    private func articleCard(_ item: NewsItem) -> some View {
        Button {
            if let url = NewsContent.articleURL(item.url) {
                selectedArticle = SafariArticleURL(url: url)
            }
        } label: {
            VStack(alignment: .leading, spacing: 10) {
                HStack(spacing: 6) {
                    Text(item.source)
                        .font(.caption.weight(.bold))
                        .foregroundStyle(LidomTheme.text)
                        .lineLimit(1)
                    let rel = L10n.relativeTime(from: item.publishedAt)
                    if !rel.isEmpty {
                        Text("· \(rel)")
                            .font(.caption)
                            .foregroundStyle(LidomTheme.muted)
                    }
                    if let pill = categoryPill(item.category) {
                        Text(pill.0)
                            .font(.caption2.weight(.bold))
                            .foregroundStyle(pill.1)
                            .padding(.horizontal, 7)
                            .padding(.vertical, 2)
                            .background(pill.1.opacity(0.18), in: Capsule())
                    }
                    Spacer(minLength: 0)
                }

                HStack(alignment: .top, spacing: 12) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(item.title)
                            .font(.headline.weight(.bold))
                            .foregroundStyle(LidomTheme.text)
                            .multilineTextAlignment(.leading)
                        if !item.snippet.isEmpty {
                            Text(item.snippet)
                                .font(.subheadline)
                                .foregroundStyle(LidomTheme.muted)
                                .lineLimit(3)
                                .multilineTextAlignment(.leading)
                        }
                    }
                    Spacer(minLength: 0)
                    if let imgUrl = NewsContent.articleURL(item.imageUrl) {
                        AsyncImage(url: imgUrl) { phase in
                            switch phase {
                            case .success(let image):
                                image
                                    .resizable()
                                    .scaledToFill()
                                    .frame(width: 78, height: 78)
                                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                            default:
                                EmptyView()
                            }
                        }
                    }
                }

                if item.isLeague || !item.teamIds.isEmpty {
                    badgeRow(teamIds: item.teamIds, isLeague: item.isLeague)
                }
            }
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .lidomCard(radius: 18)
        }
        .buttonStyle(.plain)
    }

    private func transactionRow(_ item: NewsItem) -> some View {
        HStack(spacing: 0) {
            Rectangle()
                .fill(gold)
                .frame(width: 3)
            VStack(alignment: .leading, spacing: 8) {
                HStack(spacing: 6) {
                    if let pill = categoryPill(item.category) {
                        Text(pill.0)
                            .font(.caption2.weight(.bold))
                            .foregroundStyle(pill.1)
                            .padding(.horizontal, 7)
                            .padding(.vertical, 2)
                            .background(pill.1.opacity(0.18), in: Capsule())
                    }
                    Text(item.source)
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(LidomTheme.muted)
                    let rel = L10n.relativeTime(from: item.publishedAt)
                    if !rel.isEmpty {
                        Text("· \(rel)")
                            .font(.caption)
                            .foregroundStyle(LidomTheme.muted)
                    }
                }
                Text(L10n.localizeTransaction(item.title))
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(LidomTheme.text)
                    .fixedSize(horizontal: false, vertical: true)
                if !item.teamIds.isEmpty {
                    badgeRow(teamIds: item.teamIds, isLeague: false)
                }
            }
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .background(LidomTheme.card.opacity(0.82), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .stroke(LidomTheme.hairline, lineWidth: 1)
        )
    }

    private func badgeRow(teamIds: [Int], isLeague: Bool) -> some View {
        HStack(spacing: 6) {
            if isLeague {
                Text("LIDOM")
                    .font(.caption2.weight(.bold))
                    .foregroundStyle(gold)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .background(gold.opacity(0.16), in: Capsule())
                    .overlay(Capsule().stroke(gold.opacity(0.45), lineWidth: 1))
            }
            ForEach(Array(teamIds.prefix(4)), id: \.self) { tid in
                if let team = teamsById[tid] {
                    HStack(spacing: 4) {
                        TeamCrest(abbreviation: team.abbreviation, teamId: team.id, colorHex: team.primaryColor, size: 15)
                        Text(team.abbreviation)
                            .font(.caption2.weight(.bold))
                            .foregroundStyle(LidomTheme.text)
                    }
                    .padding(.horizontal, 7)
                    .padding(.vertical, 3)
                    .background(LidomTheme.cardAlt, in: Capsule())
                    .overlay(Capsule().stroke(LidomTheme.hairline, lineWidth: 1))
                }
            }
        }
    }

    private var emptyBox: some View {
        Text(L10n.newsEmpty)
            .font(.subheadline)
            .foregroundStyle(LidomTheme.muted)
            .frame(maxWidth: .infinity, alignment: .center)
            .padding(24)
            .lidomCard(radius: 16)
    }

    private func errorBanner(_ message: String) -> some View {
        HStack {
            Text(message)
                .font(.footnote)
                .foregroundStyle(LidomTheme.warning)
            Spacer()
            Button(L10n.newsRetry) {
                Task { await model.load(preferences: preferences, reset: true) }
            }
            .font(.caption.weight(.bold))
            .foregroundStyle(gold)
        }
        .padding(14)
        .lidomCard(radius: 14)
    }

    private var loadMoreButton: some View {
        Button {
            Task { await model.load(preferences: preferences, reset: false) }
        } label: {
            Group {
                if model.isLoadingMore {
                    ProgressView().tint(gold)
                } else {
                    Text(L10n.newsLoadMore)
                        .font(.subheadline.weight(.bold))
                        .foregroundStyle(gold)
                }
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 12)
            .lidomCard(radius: 14)
        }
        .buttonStyle(.plain)
        .disabled(model.isLoadingMore)
    }
}
