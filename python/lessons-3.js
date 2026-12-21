const COFFEE = `day,drink,cups,price
Mon,latte,12,3.5
Mon,tea,8,2.0
Tue,latte,15,3.5
Tue,mocha,6,4.0
Wed,tea,11,2.0
Wed,latte,9,3.5
Thu,mocha,10,4.0
Fri,latte,22,3.5
Fri,tea,14,2.0
`;
const COFFEE2 = `day,drink,cups,price
Sat,juice,30,3.0
Sat,tea,10,2.0
Sun,juice,5,3.0
Sun,cocoa,21,4.5
`;
const GYM = `name,plan,visits
Ana,basic,8
ben ,PRO,15
Cy,Basic,
Dee,pro,21
Dee,pro,21
eli, basic,3
`;
const ORDERS = `order_id,city,qty,price
1,leeds,2,10.0
2,York ,1,25.0
3,LEEDS,,10.0
4,Hull,4,5.5
4,Hull,4,5.5
5, york,3,8.0
6,Leeds,5,12.0
7,hull,1,oops
8,Bath,2,30.0
`;
const ORDERS2 = `order_id,city,qty,price
1,RIPON,1,100
1,RIPON,1,100
2, ripon ,2,5
3,Ely,,50
4,ely,10,20
5,Ely,1,free
`;
const STREAMS = `month,artist,plays,minutes
1,Nova,120,3.0
1,Kite,80,4.0
2,nova ,150,3.0
2,Kite,95,4.0
2,Kite,95,4.0
3,NOVA,90,3.0
3,Kite,,4.0
3,Moss,60,5.0
4,Nova,200,3.0
4,kite,130,4.0
4,Moss,85,5.0
`;
const STREAMS2 = `month,artist,plays,minutes
1,ZED,10,2.0
2,zed ,20,2.0
2,Yan,100,1.0
2,Yan,100,1.0
3,yan,,1.0
3,Zed,5,2.0
`;

WORLDS.push({ id: 'pandas', day: 3, name: 'pandas', blurb: 'Tables of data, sliced in one line.', items: [
{ id: 'p1', name: 'Your first table', steps: [
  T`**pandas** is a library for tables. Everyone imports it under the short name \`pd\`. A table is called a **DataFrame**. The first run downloads pandas, so give it a moment.`,
  { c: T`import pandas as pd

df = pd.DataFrame({
    "name": ["Ana", "Ben", "Cy"],
    "age": [31, 27, 45],
})
print(df)` },
  T`It is a dictionary of lists: each key is a column name. The numbers on the left are the **index**, the row labels.`,
  T`\`df.shape\` is (rows, columns). \`df["age"]\` picks out one column, called a **Series**. It has its own maths: \`.sum()\`, \`.mean()\`, \`.max()\`.`,
  { c: T`import pandas as pd
df = pd.DataFrame({"name": ["Ana", "Ben", "Cy"], "age": [31, 27, 45]})
print(df.shape)
print(df["age"].mean())
print(df["age"].max())` },
  { q: 'What does df.shape give for this table?', code: T`df = pd.DataFrame({
    "a": [1, 2, 3],
    "b": [4, 5, 6],
})`, o: ['(2, 3)', '(3, 2)', '6', '(3, 3)'], a: 1, w: 'Rows first, then columns: 3 rows, 2 columns. The index does not count.' },
 ], task: { do: T`Make a DataFrame \`df\` with the columns \`game\` and \`hours\`, for these three rows: Chess 12, Tetris 30, Pong 6. Store the total hours in \`total\` and the average in \`average\`.`,
  start: T`import pandas as pd

`, sol: T`import pandas as pd

df = pd.DataFrame({
    "game": ["Chess", "Tetris", "Pong"],
    "hours": [12, 30, 6],
})
total = df["hours"].sum()
average = df["hours"].mean()
print(df)
print(total, average)`,
  hints: ['Two keys, "game" and "hours", each with a list of three values.', 'df["hours"] is the column. Add .sum() or .mean().'],
  checks: [['df has the right columns', T`d = need("df"); assert list(d.columns) == ["game", "hours"], "Columns: %s" % list(d.columns)`], ['df has the right rows', T`assert g["df"].values.tolist() == [["Chess", 12], ["Tetris", 30], ["Pong", 6]], "Rows: %s" % g["df"].values.tolist()`], ['total is 48', T`assert need("total") == 48, "total is %r." % g["total"]`], ['average is 16', T`assert near(need("average"), 16), "average is %r." % g["average"]`]] } },

{ id: 'p2', name: 'Reading a file', steps: [
  T`Real data comes in files. A **CSV** is a plain text table with commas between the columns. There is one here called \`coffee.csv\`: a week of sales in a café.`,
  { c: T`import pandas as pd
df = pd.read_csv("coffee.csv")
print(df.head(3))
print(df.shape)` },
  T`Always look before you work. \`head()\` shows the first rows, \`dtypes\` shows what type each column is, and \`describe()\` sums up the numbers.`,
  { c: T`import pandas as pd
df = pd.read_csv("coffee.csv")
print(df.dtypes)
print(df["cups"].describe())` },
  T`For a column of words, \`unique()\` lists the different values and \`value_counts()\` counts each one. That is your counting dictionary, in one call.`,
  { c: T`import pandas as pd
df = pd.read_csv("coffee.csv")
print(df["drink"].unique())
print(df["drink"].value_counts())` },
  { q: 'Which line tells you how often each drink appears?', o: ['df["drink"].sum()', 'df["drink"].value_counts()', 'df["drink"].unique()', 'df.shape'], a: 1, w: 'unique lists the values without counting them.' },
 ], task: { do: T`Load \`coffee.csv\` into \`df\`. Store the total number of cups in \`cups\`, the biggest single row of cups in \`busiest\`, and the number of **different** drinks in \`kinds\`.`, files: { 'coffee.csv': COFFEE },
  start: T`import pandas as pd

`, sol: T`import pandas as pd

df = pd.read_csv("coffee.csv")
cups = df["cups"].sum()
busiest = df["cups"].max()
kinds = len(df["drink"].unique())
print(cups, busiest, kinds)`,
  hints: ['pd.read_csv("coffee.csv") gives you the table.', 'unique() returns a list-like thing. What tells you how long a list is?'],
  checks: [['cups is 107', T`assert need("cups") == 107, "cups is %r." % g["cups"]`], ['busiest is 22', T`assert need("busiest") == 22, "busiest is %r." % g["busiest"]`], ['kinds is 3', T`assert need("kinds") == 3, "kinds is %r." % g["kinds"]`], ['Works when the file changes', `r = rerun(files={"coffee.csv": ${JSON.stringify(COFFEE2)}}); assert (r.g["cups"], r.g["busiest"], r.g["kinds"]) == (66, 30, 3), "With another file expected 66, 30, 3. Got %s, %s, %s." % (r.g["cups"], r.g["busiest"], r.g["kinds"])`]] } },

{ id: 'p3', name: 'Filtering rows', steps: [
  T`Compare a column with something and you get True or False for **every row at once**. No loop needed.`,
  { c: T`import pandas as pd
df = pd.read_csv("coffee.csv")
print(df["cups"] > 12)` },
  T`Put that inside \`df[...]\` to keep only the True rows.`,
  { c: T`import pandas as pd
df = pd.read_csv("coffee.csv")
busy = df[df["cups"] > 12]
print(busy)` },
  T`Combine tests with \`&\` (and) and \`|\` (or). Each test needs its **own brackets**, or pandas complains. The words \`and\` and \`or\` do not work here.`,
  { c: T`import pandas as pd
df = pd.read_csv("coffee.csv")
print(df[(df["drink"] == "tea") & (df["cups"] > 10)])` },
  { q: 'Which line keeps the tea rows?', o: ['df["tea"]', 'df["drink"] == "tea"', 'df[df["drink"] == "tea"]', 'df[drink == "tea"]'], a: 2, w: 'The second option only gives you a column of True and False. You have to put it back inside df[...] to get rows.' },
 ], task: { do: T`From \`coffee.csv\`, create \`lattes\` with only the latte rows, and \`big_cheap\` with the rows that sold **more than 10** cups at a price **below 3**. Store the total number of latte cups in \`latte_cups\`.`, files: { 'coffee.csv': COFFEE },
  start: T`import pandas as pd
df = pd.read_csv("coffee.csv")

`, sol: T`import pandas as pd
df = pd.read_csv("coffee.csv")

lattes = df[df["drink"] == "latte"]
big_cheap = df[(df["cups"] > 10) & (df["price"] < 3)]
latte_cups = lattes["cups"].sum()
print(lattes)
print(big_cheap)
print(latte_cups)`,
  hints: ['lattes is a table too, so lattes["cups"].sum() works on it.', 'df[(first test) & (second test)], with brackets round each test.'],
  checks: [['lattes has 4 rows', T`d = need("lattes"); assert list(d["cups"]) == [12, 15, 9, 22], "lattes has cups %s." % list(d["cups"])`], ['big_cheap is right', T`d = need("big_cheap"); assert list(d["cups"]) == [11, 14] and set(d["drink"]) == {"tea"}, "big_cheap has cups %s." % list(d["cups"])`], ['latte_cups is 58', T`assert need("latte_cups") == 58, "latte_cups is %r." % g["latte_cups"]`]] } },

{ id: 'p4', name: 'New columns and sorting', steps: [
  T`Do maths on whole columns and store the answer as a new one. Every row is worked out at once.`,
  { c: T`import pandas as pd
df = pd.read_csv("coffee.csv")
df["sales"] = df["cups"] * df["price"]
print(df.head(3))` },
  T`\`sort_values\` puts the rows in order. It gives back a new table, so store it.`,
  { c: T`import pandas as pd
df = pd.read_csv("coffee.csv")
top = df.sort_values("cups", ascending=False)
print(top.head(3))` },
  T`\`iloc[0]\` picks a row by position, so after a sort it is the winner. Then pick a column from that row.`,
  { c: T`import pandas as pd
df = pd.read_csv("coffee.csv")
top = df.sort_values("cups", ascending=False)
print(top.iloc[0]["day"])` },
  { q: 'df has 5 rows. What happens here?', code: T`df.sort_values("price")
print(df)`, o: ['Prints the table sorted by price', 'Prints the table in its old order', 'An error', 'Prints only the price column'], a: 1, w: 'The sorted copy was thrown away. You needed df = df.sort_values("price").' },
 ], task: { do: T`Add a column \`sales\` (cups times price) to \`df\`. Create \`ranked\`, the table sorted by sales from biggest to smallest. Store the **day** of the best row in \`best_day\`.`, files: { 'coffee.csv': COFFEE },
  start: T`import pandas as pd
df = pd.read_csv("coffee.csv")

`, sol: T`import pandas as pd
df = pd.read_csv("coffee.csv")

df["sales"] = df["cups"] * df["price"]
ranked = df.sort_values("sales", ascending=False)
best_day = ranked.iloc[0]["day"]
print(ranked)
print(best_day)`,
  hints: ['Make the column before you sort by it.', 'Biggest first is ascending=False.', 'ranked.iloc[0] is the top row. Add ["day"].'],
  checks: [['df has the sales column', T`d = need("df"); assert "sales" in d, "No sales column yet."; assert near(d["sales"].sum(), 58 * 3.5 + 33 * 2 + 16 * 4), "The sales column adds up to %s." % d["sales"].sum()`], ['ranked runs from biggest to smallest', T`v = list(need("ranked")["sales"]); assert v == sorted(v, reverse=True) and len(v) == 9, "Order: %s" % v`], ['best_day is Fri', T`assert need("best_day") == "Fri", "best_day is %r." % g["best_day"]`], ['Works when the file changes', `r = rerun(files={"coffee.csv": ${JSON.stringify(COFFEE2)}}); assert r.g["best_day"] == "Sun", "With another file expected Sun, got %r." % r.g["best_day"]`]] } },

{ id: 'p5', name: 'Grouping', steps: [
  T`"Total per drink", "average per day": any question with **per** in it is a \`groupby\`. It splits the rows into groups, sums up each one, and puts the answers together.`,
  { c: T`import pandas as pd
df = pd.read_csv("coffee.csv")
print(df.groupby("drink")["cups"].sum())` },
  T`Read it as: group by drink, take the cups, add them up. You can swap \`sum\` for \`mean\`, \`max\` or \`count\`.`,
  T`The result is a Series, and its labels are the group names. Look one up like a dictionary. \`idxmax()\` gives the **label** of the biggest value.`,
  { c: T`import pandas as pd
df = pd.read_csv("coffee.csv")
per_drink = df.groupby("drink")["cups"].sum()
print(per_drink["tea"])
print(per_drink.idxmax())
print(per_drink.sort_values(ascending=False))` },
  { q: 'Which gives the average cups per day?', o: ['df["cups"].mean()', 'df.groupby("cups")["day"].mean()', 'df.groupby("day")["cups"].mean()', 'df["day"].mean()'], a: 2, w: 'Group by the thing after "per". Then pick the column you are measuring.' },
 ], task: { do: T`Which drink earns the most money? Create \`per_drink\`, the total sales (cups times price) for each drink, sorted from biggest to smallest. Store the name of the best earner in \`winner\`, and the number of cups sold on each day in \`per_day\`.`, files: { 'coffee.csv': COFFEE },
  start: T`import pandas as pd
df = pd.read_csv("coffee.csv")

`, sol: T`import pandas as pd
df = pd.read_csv("coffee.csv")

df["sales"] = df["cups"] * df["price"]
per_drink = df.groupby("drink")["sales"].sum().sort_values(ascending=False)
winner = per_drink.idxmax()
per_day = df.groupby("day")["cups"].sum()
print(per_drink)
print(winner)
print(per_day)`,
  hints: ['You need a sales column first, then a groupby on drink.', 'You can chain: df.groupby(...)[...].sum().sort_values(...)', 'per_day is a second groupby, this time on day, adding up cups.'],
  checks: [['per_drink has the right totals', T`s = need("per_drink"); assert dict(s) == {"latte": 203.0, "tea": 66.0, "mocha": 64.0}, "per_drink is %s." % dict(s)`], ['per_drink is sorted, biggest first', T`assert list(g["per_drink"].index) == ["latte", "tea", "mocha"], "Order: %s" % list(g["per_drink"].index)`], ['winner is latte', T`assert need("winner") == "latte", "winner is %r." % g["winner"]`], ['per_day counts cups', T`assert dict(need("per_day")) == {"Mon": 20, "Tue": 21, "Wed": 20, "Thu": 10, "Fri": 36}, "per_day is %s." % dict(g["per_day"])`]] } },

{ id: 'p6', name: 'Cleaning messy data', steps: [
  T`Most data work is cleaning. Here is a gym list with a bit of everything wrong: a missing number, a repeated row, and untidy text.`,
  { c: T`import pandas as pd
df = pd.read_csv("gym.csv")
print(df)
print(df.isna().sum())   # gaps in each column` },
  T`A gap shows as \`NaN\`. Either drop those rows with \`dropna()\`, or fill them with \`fillna(0)\`. Which is right depends on what the gap **means**: "did not come" is a 0, "nobody wrote it down" is not.`,
  { c: T`import pandas as pd
df = pd.read_csv("gym.csv")
df = df.drop_duplicates()
print(len(df), "rows after removing repeats")
print(df.dropna(subset=["visits"]))` },
  T`For text, put \`.str\` in front of the string tools you know, and they work on the whole column.`,
  { c: T`import pandas as pd
df = pd.read_csv("gym.csv")
df["plan"] = df["plan"].str.strip().str.lower()
print(df["plan"].unique())` },
  T`If a number column has junk like "oops" in it, pandas reads the whole column as text. \`pd.to_numeric(..., errors="coerce")\` turns it into numbers and makes the junk into NaN, ready to drop.`,
  { c: T`import pandas as pd
s = pd.Series(["5", "oops", "7"])
print(pd.to_numeric(s, errors="coerce"))` },
  { q: 'Why clean the text before a groupby?', o: ['It runs faster', '"Pro", "PRO" and "pro " would be three groups', 'groupby fails on capitals', 'You do not need to'], a: 1, w: 'pandas compares text exactly. Your totals would be split up, with no error to warn you.' },
 ], task: { do: T`Clean \`gym.csv\` into \`df\`: remove repeated rows, fill missing visits with 0, make \`name\` tidy with a capital first letter, and \`plan\` tidy and lowercase. Then create \`per_plan\`, the **average** visits for each plan.`, files: { 'gym.csv': GYM },
  start: T`import pandas as pd
df = pd.read_csv("gym.csv")

`, sol: T`import pandas as pd
df = pd.read_csv("gym.csv")

df = df.drop_duplicates()
df["visits"] = df["visits"].fillna(0)
df["name"] = df["name"].str.strip().str.title()
df["plan"] = df["plan"].str.strip().str.lower()
per_plan = df.groupby("plan")["visits"].mean()
print(df)
print(per_plan)`,
  hints: ['Each fix is one line that stores its result back: df["visits"] = df["visits"].fillna(0)', 'For text columns: .str.strip().str.title() or .str.strip().str.lower()'],
  checks: [['No repeated rows', T`d = need("df"); assert len(d) == 5, "df has %d rows, expected 5." % len(d)`], ['No gaps in visits', T`assert g["df"]["visits"].isna().sum() == 0, "There is still a gap in visits."`], ['Names and plans are tidy', T`d = g["df"]; assert list(d["name"]) == ["Ana", "Ben", "Cy", "Dee", "Eli"], "Names: %s" % list(d["name"]); assert set(d["plan"]) == {"basic", "pro"}, "Plans: %s" % sorted(set(d["plan"]))`], ['per_plan is right', T`s = need("per_plan"); assert near(s["pro"], 18) and near(s["basic"], 11 / 3), "per_plan is %s." % dict(s)`]] } },
], boss: { id: 'b6', name: 'The Data Kraken', sprite: 'kraken', line: 'I have wrapped a tentacle round every row of this file. Pull the truth out, if you can.',
  brief: T`\`orders.csv\` is a mess. Which city makes the most money? Look at the file before you do anything else.
Create \`clean\`: no repeated rows, no rows with a missing or unreadable \`qty\` or \`price\`, city names tidy like \`Leeds\`, and a new column \`revenue\` (qty times price).
Create \`by_city\`: the total revenue for each city, biggest first.
Create \`best_city\`: the name of the top city.
Then print one line for **every** city that made 50 or more, biggest first, like this: \`Leeds: 80.00\`
The kraken will swap the file for another one.`, files: { 'orders.csv': ORDERS },
  start: T`import pandas as pd

`, sol: T`import pandas as pd

df = pd.read_csv("orders.csv")
clean = df.drop_duplicates().copy()
clean["city"] = clean["city"].str.strip().str.title()
clean["qty"] = pd.to_numeric(clean["qty"], errors="coerce")
clean["price"] = pd.to_numeric(clean["price"], errors="coerce")
clean = clean.dropna(subset=["qty", "price"]).copy()
clean["revenue"] = clean["qty"] * clean["price"]
by_city = clean.groupby("city")["revenue"].sum().sort_values(ascending=False)
best_city = by_city.idxmax()
for city, amount in by_city.items():
    if amount >= 50:
        print(f"{city}: {amount:.2f}")`,
  hints: ['Print the raw table and its dtypes first. Which column should be numbers but is not? (Lesson: Cleaning messy data)', 'Order matters: turn the junk into NaN before you drop the NaN rows, and only multiply after that.', 'A Series has .items(), just like a dictionary. So the last part is a plain for loop with an if. (Lesson: Dictionaries)'],
  checks: [['clean has only the good rows', T`d = need("clean"); assert sorted(d["order_id"]) == [1, 2, 4, 5, 6, 8], "clean has order ids %s." % sorted(d["order_id"])`], ['City names are tidy', T`assert set(g["clean"]["city"]) == {"Leeds", "York", "Hull", "Bath"}, "Cities: %s" % sorted(set(g["clean"]["city"]))`], ['by_city is right and sorted', T`s = need("by_city"); w = [("Leeds", 80.0), ("Bath", 60.0), ("York", 49.0), ("Hull", 22.0)]; assert [(k, float(v)) for k, v in s.items()] == w, "by_city is %s." % dict(s)`], ['best_city, and the printed lines', T`assert need("best_city") == "Leeds", "best_city is %r." % g["best_city"]; assert [l for l in lines if re.fullmatch(r"\w+: \d+\.\d\d", l)] == ["Leeds: 80.00", "Bath: 60.00"], "Your last lines: %s" % lines[-3:]`], ['Survives a different file', `r = rerun(files={"orders.csv": ${JSON.stringify(ORDERS2)}}); s = {k: float(v) for k, v in r.g["by_city"].items()}; assert s == {"Ely": 200.0, "Ripon": 110.0} and r.g["best_city"] == "Ely", "With another file expected Ely 200 and Ripon 110, got %s." % s`]] } });

WORLDS.push({ id: 'charts', day: 3, name: 'matplotlib', blurb: 'Turn numbers into pictures people understand.', items: [
{ id: 'm1', name: 'Line charts', steps: [
  T`**matplotlib** draws charts. You use its \`pyplot\` part, known to everyone as \`plt\`. Give \`plot\` a list for across (x) and a list for up (y). \`plt.show()\` displays the result, here in the **Charts** tab.`,
  { c: T`import matplotlib.pyplot as plt

days = [1, 2, 3, 4, 5]
steps = [4000, 6500, 3000, 8000, 7200]
plt.plot(days, steps)
plt.show()` },
  T`A chart without labels is a puzzle. Add a title and name both axes, every time, **before** \`show()\`.`,
  { c: T`import matplotlib.pyplot as plt

plt.plot([1, 2, 3], [10, 30, 20], marker="o")
plt.title("Visitors this week")
plt.xlabel("Day")
plt.ylabel("Visitors")
plt.show()` },
  T`Use a line when the x values follow on from each other, usually time.`,
  { q: 'What goes wrong here?', code: T`plt.plot([1, 2, 3], [5, 6])
plt.show()`, o: ['Nothing, it draws 2 points', 'The last y becomes 0', 'An error: the lists have different lengths', 'It draws 3 points'], a: 2, w: 'Every x needs a y. You will see "x and y must have same first dimension".' },
 ], task: { do: T`Draw a line chart of \`temps\` against \`hours\`, with round markers. Title it \`Temperature today\`, and label the axes \`Hour\` and \`Degrees\`.`,
  start: T`import matplotlib.pyplot as plt

hours = [6, 9, 12, 15, 18]
temps = [8, 12, 17, 18, 13]

`, sol: T`import matplotlib.pyplot as plt

hours = [6, 9, 12, 15, 18]
temps = [8, 12, 17, 18, 13]

plt.plot(hours, temps, marker="o")
plt.title("Temperature today")
plt.xlabel("Hour")
plt.ylabel("Degrees")
plt.show()`,
  hints: ['hours go across, so they come first: plt.plot(hours, temps, ...)', 'marker="o" goes inside plot.'],
  checks: [['Plots temps against hours', T`l = axes()[0].lines; assert l, "There is no line."; assert list(l[0].get_xdata()) == [6, 9, 12, 15, 18] and list(l[0].get_ydata()) == [8, 12, 17, 18, 13], "x is %s, y is %s." % (list(l[0].get_xdata()), list(l[0].get_ydata()))`], ['Has round markers', T`assert axes()[0].lines[0].get_marker() == "o"`], ['Has the title', T`t = axes()[0].get_title(); assert t == "Temperature today", "The title is %r." % t`], ['Both axes are labelled', T`a = axes()[0]; assert (a.get_xlabel(), a.get_ylabel()) == ("Hour", "Degrees"), "Labels: %r and %r." % (a.get_xlabel(), a.get_ylabel())`]] } },

{ id: 'm2', name: 'Bar charts', steps: [
  T`Bars compare separate things: products, cities, people. The first list is the names, the second the heights.`,
  { c: T`import matplotlib.pyplot as plt

pets = ["Dog", "Cat", "Fish"]
owners = [12, 9, 4]
plt.bar(pets, owners, color="teal")
plt.title("Pets on our street")
plt.show()` },
  T`\`color\` can also be a list, one per bar. That lets you grey everything out and highlight the one that matters.`,
  { c: T`import matplotlib.pyplot as plt

plt.bar(["A", "B", "C"], [5, 9, 3], color=["lightgrey", "tomato", "lightgrey"])
plt.title("B sells the most")
plt.show()` },
  T`Long names? \`plt.barh(names, values)\` lays the bars on their side. A good title says what the chart **shows**, not just what it is about.`,
  { q: 'Which chart suits "sales in each of 4 shops"?', o: ['A line, because sales are numbers', 'Bars, because shops are separate things', 'Either is fine', 'Neither'], a: 1, w: 'A line suggests that something flows from one shop to the next.' },
 ], task: { do: T`Draw a bar chart of the scores. Paint the bar with the **highest** score \`gold\` and every other bar \`grey\`. Work the colours out with code, because I will change the scores. Give it any title.`,
  start: T`import matplotlib.pyplot as plt

names = ["Ana", "Ben", "Cy", "Dee"]
scores = [55, 82, 74, 60]

`, sol: T`import matplotlib.pyplot as plt

names = ["Ana", "Ben", "Cy", "Dee"]
scores = [55, 82, 74, 60]

colors = []
for s in scores:
    if s == max(scores):
        colors.append("gold")
    else:
        colors.append("grey")
plt.bar(names, scores, color=colors)
plt.title("Ben is in the lead")
plt.show()`,
  hints: ['Build a list of colours, one per score, before you draw.', 'Loop over scores. If s equals max(scores), append "gold", otherwise "grey".'],
  checks: [['4 bars with the right heights', T`h = [p.get_height() for p in axes()[0].patches]; assert h == [55, 82, 74, 60], "Bar heights: %s" % h`], ['Only the top bar is gold', T`
import matplotlib.colors as mc
c = [mc.to_hex(p.get_facecolor()) for p in axes()[0].patches]
assert c == [mc.to_hex(x) for x in ("grey", "gold", "grey", "grey")], "The colours do not match: gold for 82, grey for the rest."`], ['Has a title', T`assert axes()[0].get_title().strip(), "Add a title."`], ['The highlight moves with the data', T`
import matplotlib.colors as mc
r = rerun(scores=[99, 1, 2, 3]); assert mc.to_hex(r.figs[-1].axes[0].patches[0].get_facecolor()) == mc.to_hex("gold"), "With Ana on 99, Ana's bar should be gold."`]] } },

{ id: 'm3', name: 'Scatter and histogram', steps: [
  T`A **scatter** chart puts a dot at each pair of numbers. Use it to ask "do these two things move together?"`,
  { c: T`import matplotlib.pyplot as plt

study = [1, 2, 3, 5, 6, 8]
marks = [40, 48, 55, 61, 72, 85]
plt.scatter(study, marks)
plt.title("More study, better marks")
plt.xlabel("Hours")
plt.ylabel("Mark")
plt.show()` },
  T`Moving together does not prove that one **causes** the other. Ice cream sales and sunburn also rise together.`,
  T`A **histogram** takes one list and shows how the values spread out. It sorts them into boxes called bins and counts each box.`,
  { c: T`import matplotlib.pyplot as plt

ages = [18, 19, 21, 22, 22, 23, 25, 31, 34, 52]
plt.hist(ages, bins=5)
plt.title("Most of the class is under 25")
plt.show()` },
  { q: 'You have 500 delivery times and want to see what is typical. Which chart?', o: ['A line', 'A scatter', 'A histogram', 'A bar for each delivery'], a: 2, w: 'One list of numbers, and a question about how it is spread. That is a histogram.' },
 ], task: { do: T`Draw a scatter chart of \`price\` (across) against \`rating\` (up), but only for the places that cost **less than 50**. Label the axes \`Price\` and \`Rating\`, and give it a title.`,
  start: T`import matplotlib.pyplot as plt

price = [12, 80, 25, 40, 65, 18]
rating = [3.9, 4.8, 4.2, 4.5, 4.1, 3.5]

`, sol: T`import matplotlib.pyplot as plt

price = [12, 80, 25, 40, 65, 18]
rating = [3.9, 4.8, 4.2, 4.5, 4.1, 3.5]

x = []
y = []
for i in range(len(price)):
    if price[i] < 50:
        x.append(price[i])
        y.append(rating[i])
plt.scatter(x, y)
plt.title("Paying more gets you a bit more")
plt.xlabel("Price")
plt.ylabel("Rating")
plt.show()`,
  hints: ['The two lists line up by position. If you keep price[i], you must keep rating[i] too.', 'Loop with for i in range(len(price)): and build two new lists.'],
  checks: [['It is a scatter chart', T`assert axes()[0].collections, "No dots found. Use plt.scatter."`], ['Shows only the 4 cheap places', T`p = sorted(map(tuple, axes()[0].collections[0].get_offsets().tolist())); assert p == [(12.0, 3.9), (18.0, 3.5), (25.0, 4.2), (40.0, 4.5)], "Your dots: %s" % p`], ['Title and labels', T`a = axes()[0]; assert a.get_title().strip(), "Add a title."; assert (a.get_xlabel(), a.get_ylabel()) == ("Price", "Rating"), "Labels: %r and %r." % (a.get_xlabel(), a.get_ylabel())`]] } },

{ id: 'm4', name: 'Several lines, several charts', steps: [
  T`Call \`plot\` twice to draw two lines on the same chart. Give each a \`label\`, and \`plt.legend()\` shows which is which.`,
  { c: T`import matplotlib.pyplot as plt

months = [1, 2, 3, 4]
plt.plot(months, [5, 7, 6, 9], label="Leeds")
plt.plot(months, [3, 4, 8, 8], label="York")
plt.legend()
plt.title("York is catching up")
plt.show()` },
  T`For separate charts side by side, use \`plt.subplots(rows, columns)\`. It gives you the whole picture (\`fig\`) and a list of charts (\`ax\`). On those, the names change slightly: \`set_title\`, \`set_xlabel\`.`,
  { c: T`import matplotlib.pyplot as plt

fig, ax = plt.subplots(1, 2, figsize=(9, 3.5))
ax[0].plot([1, 2, 3], [2, 4, 3])
ax[0].set_title("Left")
ax[1].bar(["a", "b"], [5, 8])
ax[1].set_title("Right")
plt.tight_layout()
plt.show()` },
  { q: 'After fig, ax = plt.subplots(1, 3), how do you draw on the last chart?', o: ['ax.plot(...)', 'ax[3].plot(...)', 'ax[2].plot(...)', 'plt.plot(ax)'], a: 2, w: 'ax works like a list, and positions start at 0. So the third one is ax[2].' },
 ], task: { do: T`Make one figure with two charts side by side. **Left:** two lines over \`weeks\`, with \`run\` labelled \`Running\` and \`swim\` labelled \`Swimming\`, and a legend. **Right:** a bar chart with two bars, \`Running\` and \`Swimming\`, showing the **total** of each. Give both charts a title.`,
  start: T`import matplotlib.pyplot as plt

weeks = [1, 2, 3, 4]
run = [10, 12, 9, 15]
swim = [4, 5, 7, 8]

`, sol: T`import matplotlib.pyplot as plt

weeks = [1, 2, 3, 4]
run = [10, 12, 9, 15]
swim = [4, 5, 7, 8]

fig, ax = plt.subplots(1, 2, figsize=(9, 3.5))
ax[0].plot(weeks, run, label="Running")
ax[0].plot(weeks, swim, label="Swimming")
ax[0].legend()
ax[0].set_title("Both are going up")
ax[1].bar(["Running", "Swimming"], [sum(run), sum(swim)])
ax[1].set_title("Total distance")
plt.tight_layout()
plt.show()`,
  hints: ['Start with fig, ax = plt.subplots(1, 2, figsize=(9, 3.5)).', 'The legend belongs to the left chart: ax[0].legend()', 'The bar heights are sum(run) and sum(swim).'],
  checks: [['Two charts in one figure', T`assert len(axes()) == 2, "Found %d chart(s) in the figure." % len(axes())`], ['Left has both lines, labelled', T`l = {x.get_label(): list(x.get_ydata()) for x in axes()[0].lines}; assert l == {"Running": [10, 12, 9, 15], "Swimming": [4, 5, 7, 8]}, "Lines found: %s" % l`], ['Left has a legend', T`assert axes()[0].get_legend(), "Call ax[0].legend()."`], ['Right shows the totals 46 and 24', T`h = [p.get_height() for p in axes()[1].patches]; assert h == [46, 24], "Bar heights: %s" % h`], ['Both have titles', T`assert all(a.get_title().strip() for a in axes()), "One of the titles is missing."`]] } },

{ id: 'm5', name: 'From pandas to a chart', steps: [
  T`This is the real workflow: read, group, draw. A grouped Series holds the two lists a bar chart needs. \`.index\` is the names and \`.values\` is the numbers.`,
  { c: T`import pandas as pd
import matplotlib.pyplot as plt

df = pd.read_csv("coffee.csv")
per_drink = df.groupby("drink")["cups"].sum()
plt.bar(per_drink.index, per_drink.values)
plt.title("Cups per drink")
plt.show()` },
  T`Sort before you draw. Bars in order are far easier to read. And columns go straight into \`plot\` or \`scatter\`, no lists needed.`,
  { c: T`import pandas as pd
import matplotlib.pyplot as plt

df = pd.read_csv("coffee.csv")
s = df.groupby("day")["cups"].sum().sort_values()
plt.barh(s.index, s.values, color="sienna")
plt.title("Friday is the busiest day")
plt.xlabel("Cups")
plt.show()` },
  { q: 'per_city is a grouped Series. Which draws one bar per city?', o: ['plt.bar(per_city)', 'plt.bar(per_city.index, per_city.values)', 'plt.bar(per_city.values, per_city.index)', 'plt.plot(per_city.sum())'], a: 1, w: 'Names first, then heights.' },
 ], task: { do: T`Using \`coffee.csv\`, draw a bar chart of the total **sales** (cups times price) for each drink, from biggest to smallest. Set the title with code so it names the winner, like this: \`Best seller: latte\`. Label the y axis \`Sales\`.`, files: { 'coffee.csv': COFFEE },
  start: T`import pandas as pd
import matplotlib.pyplot as plt

`, sol: T`import pandas as pd
import matplotlib.pyplot as plt

df = pd.read_csv("coffee.csv")
df["sales"] = df["cups"] * df["price"]
s = df.groupby("drink")["sales"].sum().sort_values(ascending=False)
plt.bar(s.index, s.values)
plt.title(f"Best seller: {s.idxmax()}")
plt.ylabel("Sales")
plt.show()`,
  hints: ['You did the sales per drink in the Grouping lesson. The chart is the new part.', 'A title is just text, so it can be an f-string. idxmax() gives the winner.'],
  checks: [['Bars show sales, biggest first', T`h = [round(p.get_height(), 2) for p in axes()[0].patches]; assert h == [203.0, 66.0, 64.0], "Bar heights: %s" % h`], ['Title is Best seller: latte', T`t = axes()[0].get_title(); assert t == "Best seller: latte", "The title is %r." % t`], ['The y axis says Sales', T`assert axes()[0].get_ylabel() == "Sales", "The y label is %r." % axes()[0].get_ylabel()`], ['Works when the file changes', `a = rerun(files={"coffee.csv": ${JSON.stringify(COFFEE2)}}).figs[-1].axes[0]; assert a.get_title() == "Best seller: juice", "With another file the title should be Best seller: juice. Got %r." % a.get_title()`]] } },
], boss: { id: 'b7', name: 'The Serpent King', sprite: 'king', line: 'Variables. Loops. Functions. Tables. Charts. Everything you have learned, all at once.',
  brief: T`Final boss. You work for a record label, and \`streams.csv\` holds monthly plays. Build a small report.
**1.** Write a function \`load(path)\` that reads a CSV and returns a clean table: no repeated rows, no rows with missing \`plays\`, artist names like \`Nova\`, and a new column \`listened\` (plays times minutes).
**2.** Create \`totals\`, a normal **dictionary** from artist to total plays.
**3.** Write a function \`grade(plays)\` that returns \`"gold"\` for 500 or more, \`"silver"\` for 300 or more, and \`"bronze"\` for anything less. Then print one line per artist, from most plays to fewest: \`Nova: 560 plays, gold\`
**4.** Draw one figure with two charts. **Left:** a line of the total plays in each month. **Right:** a bar for each artist's total \`listened\`, biggest first. Give both a title.`, files: { 'streams.csv': STREAMS, 'other.csv': STREAMS2 },
  start: T`import pandas as pd
import matplotlib.pyplot as plt

`, sol: T`import pandas as pd
import matplotlib.pyplot as plt

def load(path):
    df = pd.read_csv(path)
    df = df.drop_duplicates()
    df = df.dropna(subset=["plays"]).copy()
    df["artist"] = df["artist"].str.strip().str.title()
    df["listened"] = df["plays"] * df["minutes"]
    return df

def grade(plays):
    if plays >= 500:
        return "gold"
    if plays >= 300:
        return "silver"
    return "bronze"

df = load("streams.csv")
per_artist = df.groupby("artist")["plays"].sum().sort_values(ascending=False)
totals = {}
for artist, plays in per_artist.items():
    totals[artist] = int(plays)
    print(f"{artist}: {int(plays)} plays, {grade(plays)}")

per_month = df.groupby("month")["plays"].sum()
listened = df.groupby("artist")["listened"].sum().sort_values(ascending=False)
fig, ax = plt.subplots(1, 2, figsize=(9, 3.5))
ax[0].plot(per_month.index, per_month.values, marker="o")
ax[0].set_title("Plays per month")
ax[1].bar(listened.index, listened.values)
ax[1].set_title("Minutes listened")
plt.tight_layout()
plt.show()`,
  hints: ['Do the parts in order and run after each one. Print the table load returns before you go on.', 'pandas turned plays into 560.0 because of the gap in the column. int() gets you 560. A Series turns into a dictionary with a loop over .items(), or dict(...). (Lessons: Grouping, Dictionaries)', 'You need three groupbys: plays by artist, plays by month, listened by artist. The charts are ax[0].plot and ax[1].bar. (Lesson: Several lines, several charts)'],
  checks: [['load returns a clean table', T`d = call("load", "streams.csv"); assert d is not None, "load returned nothing. Is there a return?"; assert len(d) == 9 and set(d["artist"]) == {"Nova", "Kite", "Moss"}, "%d rows, artists %s. Expected 9 rows and 3 artists." % (len(d), sorted(set(map(str, d["artist"])))); assert "listened" in d and near(d["listened"].sum(), 560 * 3 + 305 * 4 + 145 * 5), "The listened column is missing or wrong."`], ['load works on another file', T`d = call("load", "other.csv"); assert len(d) == 4 and set(d["artist"]) == {"Zed", "Yan"}, "load(\"other.csv\") gave %d rows and artists %s. Does load use its path?" % (len(d), sorted(set(d["artist"])))`], ['totals is a dictionary', T`t = need("totals", dict); assert t == {"Nova": 560, "Kite": 305, "Moss": 145}, "totals is %s." % t`], ['grade gets the edges right', T`
for n, w in ((500, "gold"), (499, "silver"), (300, "silver"), (299, "bronze")): expect("grade", (n,), w)`], ['The report is printed in order', T`w = ["Nova: 560 plays, gold", "Kite: 305 plays, silver", "Moss: 145 plays, bronze"]; got = [l for l in lines if " plays, " in l]; assert got == w, "Expected %s, got %s" % (w, got)`], ['Left chart: plays per month', T`a = axes(); assert len(a) == 2, "Found %d chart(s), expected 2." % len(a); assert a[0].lines, "The left chart has no line."; y = [float(v) for v in a[0].lines[0].get_ydata()]; assert y == [200.0, 245.0, 150.0, 415.0], "The monthly plays are %s." % y`], ['Right chart: minutes per artist, biggest first', T`a = axes(); h = [round(float(p.get_height()), 1) for p in a[1].patches]; assert h == [1680.0, 1220.0, 725.0], "Bar heights: %s" % h; assert all(x.get_title().strip() for x in a), "Both charts need a title."`]] } });

// Everything in play order: 38 lessons and 7 bosses.
const STOPS = WORLDS.flatMap((w, wi) => [...w.items, { ...w.boss, isBoss: true }].map(s => Object.assign(s, { w: wi, task: s.task || { ...s, do: s.brief } })));
