using System.Text.Json;
using Dart27.Api.Game;
using Dart27.Api.Storage;

namespace Dart27.Tests;

public class RulesTests
{
    static readonly DateTimeOffset Before = new(2026, 12, 29, 22, 0, 0, TimeSpan.Zero);
    static readonly DateTimeOffset During = new(2026, 12, 30, 12, 30, 0, TimeSpan.Zero);
    /// <summary>The third match of that afternoon.</summary>
    static readonly DateTimeOffset Last = During.AddMinutes(195);
    static string File_(string name) => File.ReadAllText(Path.Combine(AppContext.BaseDirectory, name));
    static List<WikiMatch> Article() => Wiki.Parse(Draw.SeedText("schedule.txt"));
    static Analysis RealAnalysis() => JsonSerializer.Deserialize<Analysis>(File_("analysis.json"), AppJson.Options)!;

    static GameDoc Game()
    {
        var g = new GameDoc();
        Sync.ApplyWiki(g, Article());
        return g;
    }
    static GuessInput Pick(string winner, int loser = 2, int? high = null, bool? nine = null, bool? over = null, Most? most = null) =>
        new(winner, loser, over, high, most, nine);

    [Fact]
    public void Reads_every_match_in_the_article()
    {
        var list = Article();
        Assert.Equal(Enumerable.Range(1, 117), list.Select(w => w.No));
        Assert.Equal(110, list.Count(w => w.Done));
        var gurney = list.Single(w => w.No == 108);
        Assert.Equal(("Gian van Veen", "Daryl Gurney", 3, 4, 94.83, 96.36), (gurney.A, gurney.B, gurney.SetsA, gurney.SetsB, gurney.AvgA, gurney.AvgB));
        Assert.Equal(7, gurney.Sets.Count);
        // A typo in the template ("||avg=") must not shift the cells.
        Assert.Equal(("Kim Huybrechts", 86.93, 0, 3), (list[20].A, list[20].AvgA, list[20].SetsA, list[20].SetsB));
        // Played, but without a total yet: three sets, not finished.
        Assert.Equal((3, 0, false), (list[110].SetsA, list[110].SetsB, list[110].Done));
        Assert.Equal(During, list.Single(w => w.No == 116).StartUtc);
    }

    [Fact]
    public void The_article_fills_in_fixtures_and_the_winner_of_match_112()
    {
        var g = Game();
        Assert.Equal(115, Draw.Find(g, "r16-7").No);
        Assert.Null(Draw.Find(g, "r16-8").A);
        Assert.Equal(["michael-van-gerwen", "ryan-joyce"], Draw.Candidates(g, Draw.Find(g, "r16-8"), true).Order());
        // The evening's three matches, as the TV guide has them: 20.15, 21.45 and 23.15 in Denmark.
        Assert.Equal(["19:15", "20:45", "22:15"], new[] { "r32-1", "r16-2", "r16-1" }.Select(id => Draw.Find(g, id).StartUtc.ToString("HH:mm")));
        var list = Article();
        list[111] = list[111] with { SetsA = 2, SetsB = 4, Done = true };
        Sync.ApplyWiki(g, list);
        Assert.Equal("ryan-joyce", Draw.Find(g, "r16-8").A);
    }

    [Fact]
    public void A_stored_game_from_before_the_match_was_added_gets_it_and_keeps_the_rest()
    {
        var g = Game();
        g.Matches.RemoveAll(m => m.Id == "r32-1");
        Rules.SetResult(g, "r16-4", 4, 3);
        Assert.Equal(16, g.Matches.Count);
        Assert.Equal("andrew-gilding", Draw.Find(g, "r16-4").Winner);
        Rules.SaveGuess(g, "KT", "r32-1", Pick("ryan-joyce"), new(2026, 12, 29, 19, 14, 0, TimeSpan.Zero));
        Rules.SetResult(g, "r32-1", 4, 1);
        Assert.Equal("michael-van-gerwen", Draw.Find(g, "r16-8").A);
    }

    [Fact]
    public void Swapped_sides_in_the_article_are_turned_round()
    {
        var g = Game();
        var list = Article();
        list[114] = new(115, During, "Cam Crabtree", "Alan Soutar", 1, 4, [[3, 1], [0, 3]], 90, 99, true);
        Sync.ApplyWiki(g, list);
        var m = Draw.Find(g, "r16-7");
        Assert.Equal(("alan-soutar", 4, 1, 99d), (m.Winner, m.SetsA, m.SetsB, m.AvgA));
        Assert.Equal([1, 3], m.Sets[0]);
    }

    [Fact]
    public void Winners_move_on_through_the_fixed_bracket()
    {
        var g = Game();
        Rules.SetResult(g, "r16-1", 4, 0);
        Rules.SetResult(g, "r16-2", 1, 4);
        Rules.SetResult(g, "qf-1", 5, 3);
        Assert.Equal(("luke-littler", "rob-cross"), (Draw.Find(g, "qf-1").A, Draw.Find(g, "qf-1").B));
        Assert.Equal("luke-littler", Draw.Find(g, "sf-1").A);
        // A corrected result starts the matches after it over.
        Rules.SetResult(g, "r16-1", 0, 4);
        Assert.Equal("cor-dekker", Draw.Find(g, "qf-1").A);
        Assert.False(Draw.Find(g, "qf-1").Done);
        Assert.Null(Draw.Find(g, "sf-1").A);
    }

    [Fact]
    public void A_typed_result_survives_the_sync()
    {
        var g = Game();
        Rules.SetResult(g, "r16-4", 4, 3);
        Sync.ApplyWiki(g, Article());
        Assert.Equal("andrew-gilding", Draw.Find(g, "r16-4").Winner);
        Rules.ClearResult(g, "r16-4");
        Assert.False(Draw.Find(g, "r16-4").Done);
    }

    [Fact]
    public void Guesses_lock_when_the_match_starts()
    {
        var g = Game();
        Rules.SaveGuess(g, "KT", "r16-5", Pick("gary-anderson"), Last.AddSeconds(-1));
        Assert.Throws<RuleException>(() => Rules.SaveGuess(g, "KT", "r16-5", Pick("daryl-gurney"), Last));
        Assert.Throws<RuleException>(() => Rules.SaveGuess(g, "KT", "r16-5", Pick("luke-littler"), Before));
        Assert.Throws<RuleException>(() => Rules.SaveGuess(g, "KT", "qf-1", Pick("luke-littler"), Before));
        // Earlier than expected: sets on the board lock it too.
        Draw.Find(g, "r16-5").Sets = [[3, 1]];
        Assert.Throws<RuleException>(() => Rules.SaveGuess(g, "KT", "r16-5", Pick("daryl-gurney"), Before));
        Assert.Equal("gary-anderson", Assert.Single(g.Guesses).Winner);
    }

    [Fact]
    public void A_delayed_match_can_be_opened_again_and_locks_when_it_starts()
    {
        var g = Game();
        var m = Draw.Find(g, "r16-5");
        Assert.True(m.Locked(Last));
        Rules.Reopen(g, "r16-5", Last);
        Rules.SaveGuess(g, "KT", "r16-5", Pick("gary-anderson"), Last.AddHours(2));
        Rules.Start(g, "r16-5", Last.AddHours(2));
        Assert.True(m.Locked(Last.AddHours(2)));
        // Forgotten: the first set locks it, and then it stays locked.
        Rules.Reopen(g, "r16-5", Last.AddHours(2));
        m.Sets = [[3, 1]];
        Assert.True(m.Locked(Last.AddHours(3)));
        Assert.Throws<RuleException>(() => Rules.Reopen(g, "r16-5", Last.AddHours(3)));
        // Started too early: undone, it still locks at its time.
        Rules.Start(g, "r16-6", Before);
        Rules.Reopen(g, "r16-6", Before);
        Assert.False(Draw.Find(g, "r16-6").Locked(Before));
        Assert.True(Draw.Find(g, "r16-6").Locked(Draw.Find(g, "r16-6").StartUtc));
    }

    [Fact]
    public void The_admin_can_write_a_late_guess_but_not_change_one_made_in_time()
    {
        var g = Game();
        g.People = ["KT", "Late"];
        Rules.SaveGuess(g, "KT", "r16-5", Pick("gary-anderson"), Before);
        Assert.Throws<RuleException>(() => Rules.SaveLateGuess(g, "Late", "r16-5", Pick("gary-anderson"), Before));
        Rules.SaveLateGuess(g, "Late", "r16-5", Pick("gary-anderson"), Last);
        Rules.SaveLateGuess(g, "Late", "r16-5", Pick("daryl-gurney"), Last);
        Assert.Throws<RuleException>(() => Rules.SaveLateGuess(g, "KT", "r16-5", Pick("daryl-gurney"), Last));
        Assert.Throws<RuleException>(() => Rules.SaveLateGuess(g, "Nobody", "r16-5", Pick("daryl-gurney"), Last));
        Assert.Equal([("KT", "gary-anderson", false), ("Late", "daryl-gurney", true)], g.Guesses.Select(x => (x.By, x.Winner, x.Late)));
    }

    [Fact]
    public void The_admin_starts_a_match_and_its_guesses_lock_at_once()
    {
        var g = Game();
        Rules.SaveGuess(g, "KT", "r16-5", Pick("gary-anderson"), Before);
        Rules.Start(g, "r16-5", Before);
        Assert.Throws<RuleException>(() => Rules.SaveGuess(g, "KT", "r16-5", Pick("daryl-gurney"), Before));
        Sync.ApplyWiki(g, Article());
        Assert.True(Draw.Find(g, "r16-5").Locked(Before));
        Assert.Throws<RuleException>(() => Rules.Start(g, "qf-1", Before));
        Rules.SetResult(g, "r16-4", 4, 3);
        Assert.Throws<RuleException>(() => Rules.Start(g, "r16-4", Before));
    }

    [Fact]
    public void A_guess_stored_with_the_old_joker_still_loads_and_counts_once()
    {
        var x = JsonSerializer.Deserialize<Guess>("""{"by":"A","matchId":"r16-5","winner":"gary-anderson","winnerSets":4,"loserSets":2,"joker":true}""", AppJson.Options)!;
        var g = Game();
        g.Guesses.Add(x);
        Rules.SetResult(g, "r16-5", 2, 4);
        Assert.Equal(5, Rules.Score(Draw.Find(g, "r16-5"), x, g.Guesses)!.Total);
    }

    [Theory]
    [InlineData(6, 6, Most.Equal, 4)]
    [InlineData(6, 6, Most.A, 0)]
    [InlineData(7, 6, Most.A, 1)]
    [InlineData(7, 6, Most.Equal, 0)]
    public void Most_180s_and_the_rarer_tie(int a, int b, Most guess, int points)
    {
        var g = Game();
        Rules.SaveGuess(g, "A", "r16-5", Pick("gary-anderson", 2, null, null, null, guess), Before);
        Rules.SetResult(g, "r16-5", 2, 4);
        Rules.SetStats(g, "r16-5", new Stats { T180A = a, T180B = b });
        Assert.Equal(points, Rules.Score(Draw.Find(g, "r16-5"), g.Guesses[0], g.Guesses)!.Most180);
    }

    [Fact]
    public void Points_for_everything_right()
    {
        var g = Game();
        Rules.SaveGuess(g, "A", "r16-5", Pick("gary-anderson", 2, 120, true, true, Most.B), Before);
        Rules.SaveGuess(g, "B", "r16-5", Pick("daryl-gurney", 2, 150, false, false, Most.A), Before);
        var m = Draw.Find(g, "r16-5");
        Assert.Null(Rules.Score(m, g.Guesses[0], g.Guesses));
        Rules.SetResult(g, "r16-5", 2, 4);
        // Without statistics only the result counts; the other bets wait.
        Assert.Equal(5, Rules.Score(m, g.Guesses[0], g.Guesses)!.Total);
        m.Stats = new() { T180A = 6, T180B = 9, High = 130, NineDarter = true };
        Assert.Equal(3 + 2 + 2 + 2 + 1 + 10, Rules.Score(m, g.Guesses[0], g.Guesses)!.Total);
        Assert.Equal(0, Rules.Score(m, g.Guesses[1], g.Guesses)!.Total);
        // Equally close: both get it.
        m.Stats.High = 135;
        Assert.Equal(2, Rules.Score(m, g.Guesses[1], g.Guesses)!.High);
    }

    [Theory]
    [InlineData(0.95, 1)]
    [InlineData(0.67, 2)]
    [InlineData(0.55, 3)]
    [InlineData(0.33, 4)]
    [InlineData(0.05, 5)]
    public void An_underdog_is_worth_more_and_the_split_stands_still_once_locked(double winA, int forA)
    {
        var g = Game();
        void Odds(double p, DateTimeOffset now) { g.Predictions["r16-5"] = new() { A = "daryl-gurney", B = "gary-anderson", WinA = p }; Rules.ShareWinPoints(g, now); }
        Odds(0.5, Before);
        Odds(winA, Before);
        var m = Draw.Find(g, "r16-5");
        Assert.Equal((forA, 6 - forA), (m.WinPoints(true), m.WinPoints(false)));
        Rules.SaveGuess(g, "A", "r16-5", Pick("daryl-gurney", 1), Before);
        Rules.Start(g, "r16-5", Before);
        Odds(0.5, Before);
        Rules.SetResult(g, "r16-5", 4, 2);
        Assert.Equal(forA, Rules.Score(m, g.Guesses[0], g.Guesses)!.Total);
    }

    [Fact]
    public void Without_a_prediction_the_strengths_decide_the_points()
    {
        var g = Game();
        g.Strengths = RealAnalysis().Strengths;
        Rules.ShareWinPoints(g, new(2026, 12, 29, 18, 0, 0, TimeSpan.Zero));
        Assert.Equal((1, 5), (Draw.Find(g, "r16-1").WinPoints(true), Draw.Find(g, "r16-1").WinPoints(false)));
    }

    [Fact]
    public void A_bracket_must_hang_together_and_gives_more_the_further_it_gets()
    {
        var g = Game();
        var picks = RealAnalysis().Bracket;
        Rules.SaveBracket(g, "KT", picks, Before);
        Assert.Throws<RuleException>(() => Rules.SaveBracket(g, "KT", new() { ["r16-5"] = "gary-anderson", ["qf-3"] = "daryl-gurney" }, Before));
        Assert.Throws<RuleException>(() => Rules.SaveBracket(g, "KT", picks, Draw.BracketLock));
        var b = g.Brackets.Single();
        Rules.SetResult(g, "r16-1", 4, 1);
        Rules.SetResult(g, "r16-2", 0, 4);
        Assert.Equal(0, Rules.Score(g, b)); // played before the game opened
        Rules.SetResult(g, "r16-3", 4, 1);
        Assert.Equal(1, Rules.Score(g, b));
        Rules.SetResult(g, "qf-1", 5, 1);
        Assert.Equal(4, Rules.Score(g, b));
    }

    [Fact]
    public void Chances_add_up_to_one_in_every_match()
    {
        var g = Game();
        Sync.ApplyAnalysis(g, RealAnalysis(), Before);
        var c = Outlook.Compute(g);
        foreach (var m in g.Matches)
            Assert.Equal(1, c.Values.Sum(p => p.GetValueOrDefault(m.Id)), 2);
        Assert.Equal(0.80, c["luke-humphries"]["r16-3"], 3);
        Assert.InRange(c["luke-littler"]["f-1"], 0.35, 0.6);
        Assert.True(c["luke-humphries"]["qf-2"] < 0.8);
    }

    [Fact]
    public void Claude_plays_along_only_in_time_and_never_moves_a_line_people_guessed_on()
    {
        var a = RealAnalysis();
        var g = Game();
        Rules.SaveGuess(g, "KT", "r16-6", Pick("ross-smith", over: true), Before);
        var line = Draw.Find(g, "r16-6").Line180;
        g.Pending = new("r16-4", Before);
        Sync.ApplyAnalysis(g, a, Before);
        Assert.Equal(5, g.Guesses.Count(x => x.By == Rules.Claude));
        Assert.Equal(line, Draw.Find(g, "r16-6").Line180);
        Assert.Equal(14.5, Draw.Find(g, "r16-4").Line180);
        Assert.Null(g.Pending);
        Assert.Single(g.Brackets);

        var late = Game();
        Sync.ApplyAnalysis(late, a, Last);
        Assert.DoesNotContain(late.Guesses, x => x.MatchId == "r16-4");
        Assert.Contains("r16-4", late.Predictions.Keys); // still worth reading
        Assert.Empty(late.Brackets);
    }

    [Fact]
    public void The_admins_statistics_beat_the_analysis()
    {
        var g = Game();
        Rules.SetResult(g, "r16-4", 1, 4);
        var a = new Analysis { Stats = { ["r16-4"] = new() { High = 121 }, ["r16-5"] = new() { High = 100 } } };
        Sync.ApplyAnalysis(g, a, During);
        Assert.Equal(121, Draw.Find(g, "r16-4").Stats!.High);
        Assert.Null(Draw.Find(g, "r16-5").Stats); // not over yet
        Draw.Find(g, "r16-4").Stats = new() { High = 124, Manual = true };
        Sync.ApplyAnalysis(g, a, During);
        Assert.Equal(124, Draw.Find(g, "r16-4").Stats!.High);
        a.Stats["r16-4"].NineDarter = false; // a gap the admin left is filled
        Sync.ApplyAnalysis(g, a, During);
        Assert.Equal((124, false, true), (Draw.Find(g, "r16-4").Stats!.High, Draw.Find(g, "r16-4").Stats!.NineDarter, Draw.Find(g, "r16-4").Stats!.Manual));
    }
}
