var PLAN = (function () {
  var BOOKS = [
    ["GEN","Genesis",50,"law"],["EXO","Exodus",40,"law"],["LEV","Leviticus",27,"law"],["NUM","Numbers",36,"law"],["DEU","Deuteronomy",34,"law"],
    ["JOS","Joshua",24,"hist"],["JDG","Judges",21,"hist"],["RUT","Ruth",4,"hist"],["1SA","1 Samuel",31,"hist"],["2SA","2 Samuel",24,"hist"],["1KI","1 Kings",22,"hist"],["2KI","2 Kings",25,"hist"],["1CH","1 Chronicles",29,"hist"],["2CH","2 Chronicles",36,"hist"],["EZR","Ezra",10,"hist"],["NEH","Nehemiah",13,"hist"],["EST","Esther",10,"hist"],
    ["JOB","Job",42,"wis"],["PSA","Psalms",150,"wis"],["PRO","Proverbs",31,"wis"],["ECC","Ecclesiastes",12,"wis"],["SNG","Song of Songs",8,"wis"],
    ["ISA","Isaiah",66,"pro"],["JER","Jeremiah",52,"pro"],["LAM","Lamentations",5,"pro"],["EZK","Ezekiel",48,"pro"],["DAN","Daniel",12,"pro"],["HOS","Hosea",14,"pro"],["JOL","Joel",3,"pro"],["AMO","Amos",9,"pro"],["OBA","Obadiah",1,"pro"],["JON","Jonah",4,"pro"],["MIC","Micah",7,"pro"],["NAM","Nahum",3,"pro"],["HAB","Habakkuk",3,"pro"],["ZEP","Zephaniah",3,"pro"],["HAG","Haggai",2,"pro"],["ZEC","Zechariah",14,"pro"],["MAL","Malachi",4,"pro"],
    ["MAT","Matthew",28,"gos"],["MRK","Mark",16,"gos"],["LUK","Luke",24,"gos"],["JHN","John",21,"gos"],["ACT","Acts",28,"act"],
    ["ROM","Romans",16,"paul"],["1CO","1 Corinthians",16,"paul"],["2CO","2 Corinthians",13,"paul"],["GAL","Galatians",6,"paul"],["EPH","Ephesians",6,"paul"],["PHP","Philippians",4,"paul"],["COL","Colossians",4,"paul"],["1TH","1 Thessalonians",5,"paul"],["2TH","2 Thessalonians",3,"paul"],["1TI","1 Timothy",6,"paul"],["2TI","2 Timothy",4,"paul"],["TIT","Titus",3,"paul"],["PHM","Philemon",1,"paul"],
    ["HEB","Hebrews",13,"gen"],["JAS","James",5,"gen"],["1PE","1 Peter",5,"gen"],["2PE","2 Peter",3,"gen"],["1JN","1 John",5,"gen"],["2JN","2 John",1,"gen"],["3JN","3 John",1,"gen"],["JUD","Jude",1,"gen"],["REV","Revelation",22,"rev"]
  ];
  var BK = {};
  BOOKS.forEach(function (b, i) { BK[b[0]] = { code: b[0], name: b[1], ch: b[2], grp: b[3], idx: i }; });

  var OPTS = {
    exp: ["I’m just starting out", "I’ve read bits and pieces", "I’ve read some books all the way through", "I’ve read most or all of the Bible"],
    read: [["gos","Gospels"],["act","Acts"],["paul","Paul’s letters"],["gen","Other letters (Hebrews–Jude)"],["rev","Revelation"],["law","Genesis–Deuteronomy"],["hist","OT history (Joshua–Esther)"],["wis","Psalms and wisdom books"],["pro","Prophets"]],
    time: [["5 minutes","about 1 chapter"],["10 minutes","1–2 chapters"],["15–20 minutes","2–3 chapters"],["30 minutes","3–4 chapters"]],
    rate: [1, 1.5, 2.5, 4],
    len: [["30 days",30],["3 months",90],["6 months",180],["1 year",365]],
    when: [["Morning",7],["Lunch break",12],["Evening",19],["It changes",7]],
    focus: [["Jesus’ life","The Gospels"],["The early church","Acts and Paul’s letters"],["The big story","Key Old Testament books, then Jesus"],["Prayer and wisdom","Psalms, Proverbs and Ecclesiastes with a Gospel"],["The whole Bible","Old and New Testament side by side"],["Choose for me","Based on your answers"]],
    goals: [["know","Know Jesus more personally"],["habit","Build a daily habit that lasts"],["story","Understand how the whole Bible fits together"],["wisdom","Wisdom for big decisions"],["peace","Peace with anxiety or stress"],["prayer","Grow in prayer"],["explain","Explain my faith to others"]],
    season: [["college","Starting college or a new program"],["job","Starting a first job"],["hunting","Job hunting"],["moving","Moving to a new city"],["love","Relationships or dating"],["doubts","Questions or doubts about faith"],["busy","Busy and stretched thin"],["good","All good right now"]],
    trans: [["NKJV",114,"NKJV"],["NIV",111,"NIV"],["ESV",59,"ESV"],["AVD",13,"Arabic (Van Dyck)"]],
    comm: ["Coptic Commentaries app", "No commentary, just the COMA questions"]
  };

  var ANCH = {
    know: ["JHN",15,"Abide in the vine"], habit: ["PSA",1,"Rooted like a tree by the water"], story: ["LUK",24,"Jesus explains the whole story"],
    wisdom: ["PRO",3,"Trust in the Lord with all your heart"], peace: ["PHP",4,"The peace that guards your heart"], prayer: ["LUK",11,"Lord, teach us to pray"],
    explain: ["1PE",3,"Ready to give a reason for your hope"], college: ["DAN",1,"Faithful in a new place"], job: ["COL",3,"Work as for the Lord"],
    hunting: ["MAT",6,"Seek first the kingdom"], moving: ["JER",29,"Seek the peace of the city (read the whole chapter)"], love: ["1CO",13,"What love really is"],
    doubts: ["JHN",20,"Thomas meets the risen Jesus"], busy: ["LUK",10,"Martha, Mary and the one thing needed"], good: ["PSA",103,"Bless the Lord, O my soul"]
  };

  var QC = ["What happened in the chapter just before this one?","Who are the people in this chapter, and what do you already know about them?","Where and when is this happening?","Where does this chapter sit in the story of the whole book?","What would the first readers have known that we might not?"];
  var QCP = ["What situation or feeling is the writer in?","Who is speaking here, and who are they speaking to?"];
  var QO = ["What word or phrase is repeated?","What surprised you, or seemed strange?","Write down three things this chapter shows about God.","What is the turning point, or the most important verse?","Find a contrast: before and after, proud and humble, light and dark.","Who does what? Retell the chapter in two sentences."];
  var QM = {
    know: ["What does this show you about who Jesus is? Tell him one thing you noticed today.","Where do you see God’s heart here? How will you respond to him today?"],
    habit: ["Pick one verse to carry with you today. Put it on your lock screen.","What helped you show up today? Set tomorrow’s reading time now."],
    story: ["How does this chapter fit into God’s big rescue story? Where is it heading?","What promise of God do you see here? Where do you see it pointing to Jesus?"],
    wisdom: ["What does this say about choosing well? Which decision this week does it speak to?","Whose voice is shaping your plans? What does this chapter add?"],
    peace: ["What does this show about God that calms fear? What worry will you hand him today?","What is God in control of here? Name one thing to let go of today."],
    prayer: ["Turn one verse into a prayer in your own words.","What does this teach about talking to God? Try it before you close your Bible."],
    explain: ["How would you explain this chapter to a friend in one sentence?","What question might a friend ask about this? How would you answer?"],
    base: ["What is the main point, in one sentence? What will you do about it today?","What should you believe, do or pray because of this chapter?"]
  };
  var POETRY = { PSA: 1, PRO: 1, ECC: 1, SNG: 1, JOB: 1, LAM: 1 };

  function chaptersOf(codes) { var out = []; codes.forEach(function (c) { for (var i = 1; i <= BK[c].ch; i++) out.push([c, i]); }); return out; }
  function grpCodes(g) { return BOOKS.filter(function (b) { return b[3] === g; }).map(function (b) { return b[0]; }); }
  var OT = BOOKS.slice(0, 39).map(function (b) { return b[0]; }), NT = BOOKS.slice(39).map(function (b) { return b[0]; });

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function utc(s) { return Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }
  function dayIndex(start, today) { return Math.round((utc(today) - utc(start)) / 86400000); }
  function addDays(start, n) { var d = new Date(utc(start) + n * 86400000); return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()); }
  function niceDate(s) { var D = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"], M = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]; var d = new Date(utc(s)); return D[d.getUTCDay()] + " " + d.getUTCDate() + " " + M[d.getUTCMonth()]; }

  function bits(mask, list) { return list.filter(function (_, i) { return mask & (1 << i); }).map(function (x) { return x[0]; }); }

  function encode(A) { return "p1-" + [A.e, A.r, A.t, A.l, A.w, A.f, A.g, A.s, A.tr, A.c].map(function (n) { return (n | 0).toString(36); }).join("-") + "-" + A.d; }
  function decode(code) {
    var m = /^p1-([0-9a-z]+(?:-[0-9a-z]+){9})-(\d{8})$/.exec(String(code || "").trim());
    if (!m) return null;
    var v = m[1].split("-").map(function (x) { return parseInt(x, 36); });
    var A = { e: v[0], r: v[1], t: v[2], l: v[3], w: v[4], f: v[5], g: v[6], s: v[7], tr: v[8], c: v[9], d: m[2] };
    if (A.e > 3 || A.t > 3 || A.l > 3 || A.w > 3 || A.f > 5 || A.tr > 3 || A.c > 1) return null;
    return A;
  }

  function resolveFocus(A) {
    if (A.f !== 5) return A.f;
    var g = bits(A.g, OPTS.goals);
    if (A.e === 0) return 0;
    if (g.indexOf("story") > -1) return 2;
    if (g.indexOf("peace") > -1 || g.indexOf("prayer") > -1) return 3;
    if (g.indexOf("explain") > -1) return 1;
    if (g.indexOf("know") > -1) return 0;
    return 4;
  }

  function streamsFor(A, f) {
    var readG = bits(A.r, OPTS.read), auto = A.f === 5 || f === 4;
    function later(list) { if (!auto) return list; var a = list.filter(function (c) { return readG.indexOf(BK[c].grp) < 0; }), b = list.filter(function (c) { return readG.indexOf(BK[c].grp) > -1; }); return a.concat(b); }
    if (f === 0) return [{ list: later(A.e === 0 ? ["MRK","JHN","LUK","MAT"] : ["MAT","MRK","LUK","JHN"]).concat(["ACT"]), w: 1 }];
    if (f === 1) return [{ list: later(["ACT","1TH","2TH","GAL","1CO","2CO","ROM","EPH","PHP","COL","PHM","1TI","TIT","2TI","JAS","1PE","2PE","HEB","1JN","2JN","3JN","JUD"]), w: 1 }];
    if (f === 2) return [{ list: later(["GEN","EXO","JOS","JDG","RUT","1SA","2SA","1KI","2KI","EZR","NEH","EST","DAN","JON","LUK"]), w: 1 }];
    if (f === 3) return [{ list: ["PSA","PRO","ECC"], w: 1 }, { list: A.e === 0 ? ["MRK","JHN"] : ["JHN","MRK"], w: 1 }];
    return [{ list: later(OT), w: 1.5 }, { list: later(NT), w: 1 }];
  }

  function build(A) {
    var f = resolveFocus(A), rate = OPTS.rate[A.t], total = OPTS.len[A.l][1];
    var streams = streamsFor(A, f).map(function (s) { return { ch: chaptersOf(s.list), w: s.w, i: 0 }; });
    var used = {}; streams.forEach(function (s) { s.ch.forEach(function (c) { used[c[0]] = 1; }); });
    var ext = NT.concat(OT).filter(function (c) { return !used[c]; });
    var extS = { ch: chaptersOf(ext), w: 1, i: 0 };
    var goals = bits(A.g, OPTS.goals), seasons = bits(A.s, OPTS.season);
    var anchors = goals.concat(seasons).map(function (k) { return ANCH[k]; });
    if (!anchors.length) anchors = [["PSA", 23, "The Lord is my shepherd"]];
    var mq = []; goals.forEach(function (g) { mq = mq.concat(QM[g]); }); mq = mq.concat(QM.base);
    var days = [], acc = 0, taken = 0, rd = 0, rest = 0, books = [];
    function next() {
      var best = null;
      streams.forEach(function (s) { if (s.i < s.ch.length && (!best || s.i / s.w < best.i / best.w)) best = s; });
      if (!best) best = extS.i < extS.ch.length ? extS : null;
      if (!best) return null;
      return best.ch[best.i++];
    }
    for (var n = 0; n < total; n++) {
      var date = addDays(A.d, n);
      if ((n + 1) % 7 === 0) {
        var an = anchors[rest % anchors.length]; rest++;
        days.push({ n: n + 1, date: date, rest: true, anchor: an, label: "Catch-up day · " + BK[an[0]].name + " " + an[1] });
        continue;
      }
      acc += rate; var k = Math.floor(acc + 1e-9) - taken; if (k < 1) k = 1; taken += k;
      var chs = [];
      for (var j = 0; j < k; j++) { var c = next(); if (c) chs.push(c); }
      if (!chs.length) break;
      chs.forEach(function (c) { if (books.indexOf(c[0]) < 0) books.push(c[0]); });
      var first = chs[0], isNew = first[1] === 1, poetry = POETRY[first[0]];
      var cq = isNew ? "New book: " + BK[first[0]].name + ". Read the first few verses. Who wrote it, to whom, and why?" : (poetry ? QCP[rd % QCP.length] : QC[rd % QC.length]);
      days.push({ n: n + 1, date: date, rest: false, ch: chs, label: label(chs),
        coma: { c: cq, o: QO[rd % QO.length], m: mq[rd % mq.length] },
        tip: A.e === 0 && rd < 3 ? ["Read slowly. It’s fine to read a chapter twice.", "Underline or screenshot one verse that stands out.", "Don’t worry about what you don’t understand yet. Write it down as a question."][rd] : "" });
      rd++;
    }
    var fl = OPTS.focus[f];
    return { focus: f, title: fl[0], sub: fl[1], days: days, books: books.map(function (c) { return BK[c].name; }), minutes: OPTS.time[A.t][0], length: OPTS.len[A.l][0], trans: OPTS.trans[A.tr], comm: A.c === 0 };
  }

  function label(chs) {
    var parts = [], cur = null;
    chs.forEach(function (c) { if (cur && cur.b === c[0] && c[1] === cur.e + 1) cur.e = c[1]; else { cur = { b: c[0], s: c[1], e: c[1] }; parts.push(cur); } });
    return parts.map(function (p) { var b = BK[p.b]; return b.ch === 1 ? b.name : b.name + " " + (p.s === p.e ? p.s : p.s + "–" + p.e); }).join(" · ");
  }
  function chName(c) { var b = BK[c[0]]; return b.ch === 1 ? b.name : b.name + " " + c[1]; }
  function link(tr, c) { return "https://www.bible.com/bible/" + tr[1] + "/" + c[0] + "." + c[1] + "." + tr[0]; }

  return { BOOKS: BOOKS, BK: BK, OPTS: OPTS, encode: encode, decode: decode, build: build, dayIndex: dayIndex, addDays: addDays, ymd: ymd, niceDate: niceDate, chName: chName, link: link, bits: bits };
})();

if (typeof module !== "undefined" && module.exports) module.exports = PLAN;
