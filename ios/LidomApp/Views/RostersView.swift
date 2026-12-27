import SwiftUI

struct RostersView: View {
    let api: APIClient

    var body: some View {
        TeamsView(api: api)
    }
}
