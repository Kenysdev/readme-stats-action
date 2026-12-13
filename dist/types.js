/** Shapes of the GitHub data the action works with. */
export const STAT_KEYS = [
    "commits",
    "contributions",
    "prs",
    "issues",
    "reviews",
    "contributed_to",
    "stars",
    "repos",
    "followers",
];
export const CATEGORIES = ["programming", "frontend", "devops", "data", "docs"];
/** Where language shares come from. */
export var LanguageSource;
(function (LanguageSource) {
    /**
     * Bytes of code in the repositories you own, plus the lines you added in
     * pull requests to other people's repositories (by the files' languages).
     */
    LanguageSource["ReposAndPullRequests"] = "repos_and_prs";
    /** Bytes of code in the repositories you own. */
    LanguageSource["Repositories"] = "repos";
})(LanguageSource || (LanguageSource = {}));
export var CommitMode;
(function (CommitMode) {
    CommitMode["Amend"] = "amend";
    CommitMode["New"] = "new";
    CommitMode["None"] = "none";
})(CommitMode || (CommitMode = {}));
