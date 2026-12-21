WORLDS.push({ id: 'collections', day: 2, name: 'Lists and dictionaries', blurb: 'Hold many values at once and look things up.', items: [
{ id: 'c1', name: 'Lists', steps: [
  T`A **list** holds many values in order, in square brackets. Each has a position, called its index, and counting starts at **0**.`,
  { c: T`songs = ["Halo", "Yellow", "Fix You", "Clocks"]
print(songs[0])
print(songs[2])
print(len(songs))` },
  T`Negative indexes count from the end, so \`-1\` is always the last item. A **slice** takes a run of items: \`[1:3]\` starts at index 1 and stops before 3, just like range.`,
  { c: T`songs = ["Halo", "Yellow", "Fix You", "Clocks"]
print(songs[-1])
print(songs[1:3])
print(songs[:2])` },
  { q: 'What does this print?', code: T`n = [10, 20, 30]
print(n[1] + n[-1])`, o: ['30', '40', '50', 'An error'], a: 2, w: 'n[1] is the second item, 20. n[-1] is the last, 30.' },
 ], task: { do: T`From \`queue\`, create \`first\` (the first person), \`last\` (the last person) and \`middle\` (a list of everyone in between). It must work for a queue of any length.`,
  start: T`queue = ["Ana", "Ben", "Cy", "Dee", "Eli"]

`, sol: T`queue = ["Ana", "Ben", "Cy", "Dee", "Eli"]
first = queue[0]
last = queue[-1]
middle = queue[1:-1]
print(first, last, middle)`,
  hints: ['first and last are single positions: 0 and -1.', 'A slice can use a negative stop. The stop is never included, which is just what you want here.'],
  checks: [['first is Ana', T`assert need("first") == "Ana"`], ['last is Eli', T`assert need("last") == "Eli"`], ['middle is Ben, Cy, Dee', T`assert need("middle", list) == ["Ben", "Cy", "Dee"], "middle is %r." % g["middle"]`], ['Works for a longer queue', T`r = rerun(queue=["A", "B", "C", "D", "E", "F", "G"]); assert (r.g["first"], r.g["last"], r.g["middle"]) == ("A", "G", ["B", "C", "D", "E", "F"]), "With 7 people, middle was %r and last was %r." % (r.g["middle"], r.g["last"])`]] } },

{ id: 'c2', name: 'Changing lists', steps: [
  T`Lists can grow and change. \`append\` adds to the end, \`remove\` deletes a value, and \`list[0] = ...\` replaces an item.`,
  { c: T`bag = ["rope", "map"]
bag.append("torch")
bag.remove("map")
bag[0] = "long rope"
print(bag)` },
  T`Loop over the items directly. No need for range. \`sum\`, \`max\`, \`min\` and \`sorted\` do common jobs for you.`,
  { c: T`times = [31, 28, 35]
for t in times:
    print(f"{t} minutes")
print(sum(times), max(times), sorted(times))` },
  T`The pattern to remember: start with an empty list, loop, and append the ones you want.`,
  { q: 'What does this print?', code: T`a = [3, 1, 2]
b = sorted(a)
print(a[0], b[0])`, o: ['1 1', '3 1', '3 3', '1 3'], a: 1, w: 'sorted gives you a new list and leaves the original alone. a.sort() is the one that changes a itself.' },
 ], task: { do: T`Build a list \`passed\` with every score of 50 or more, in the original order. Then create \`average\`, the average of the scores that passed.`,
  start: T`scores = [42, 77, 50, 91, 38, 64]

`, sol: T`scores = [42, 77, 50, 91, 38, 64]
passed = []
for s in scores:
    if s >= 50:
        passed.append(s)
average = sum(passed) / len(passed)
print(passed, average)`,
  hints: ['Empty list first, then a for loop with an if and an append inside.', 'An average is the sum divided by how many there are: sum(...) / len(...).'],
  checks: [['passed has the right scores', T`assert need("passed", list) == [77, 50, 91, 64], "passed is %r." % g["passed"]`], ['average is 70.5', T`assert near(need("average"), 70.5), "average is %r." % g["average"]`], ['scores is unchanged', T`assert g["scores"] == [42, 77, 50, 91, 38, 64], "Do not change the original list."`], ['Works for other scores', T`r = rerun(scores=[49, 50, 100]); assert r.g["passed"] == [50, 100] and near(r.g["average"], 75), "Got %r and %r." % (r.g["passed"], r.g["average"])`]] } },

{ id: 'c3', name: 'Cleaning up text', steps: [
  T`Real text is messy. \`strip()\` removes spaces at both ends, \`lower()\` makes it lowercase, \`title()\` Capitalises Each Word, and \`replace(a, b)\` swaps one bit for another.`,
  { c: T`raw = "  LeEds "
print(raw.strip().lower())
print(raw.strip().title())
print("1,200".replace(",", ""))` },
  T`These give back a **new** string. The original does not change unless you store the result.`,
  T`\`split(",")\` cuts text into a list at every comma. \`", ".join(list)\` glues a list back together.`,
  { c: T`row = "milk,bread,eggs"
parts = row.split(",")
print(parts)
print(" + ".join(parts))` },
  { q: 'What does this print?', code: T`name = " bo "
name.strip()
print(len(name))`, o: ['2', '4', '3', 'An error'], a: 1, w: 'strip made a new, shorter string and nobody kept it. You needed name = name.strip().' },
 ], task: { do: T`\`raw\` came from a sign-up form. Turn it into a list called \`names\`: no spaces round the names, each one starting with a capital, and no empty entries.`,
  start: T`raw = " ali, BETH ,chen,, dara "

`, sol: T`raw = " ali, BETH ,chen,, dara "
names = []
for part in raw.split(","):
    name = part.strip().title()
    if name != "":
        names.append(name)
print(names)`,
  hints: ['Split first, then loop over the pieces and clean each one.', 'Two commas in a row leave an empty string "" in the list. Only append when the cleaned name is not "".'],
  checks: [['names is Ali, Beth, Chen, Dara', T`assert need("names", list) == ["Ali", "Beth", "Chen", "Dara"], "names is %r." % g["names"]`], ['Works for other messy text', T`r = rerun(raw="ZED ,  , amy"); assert r.g["names"] == ["Zed", "Amy"], "Got %r." % r.g["names"]`]] } },

{ id: 'c4', name: 'List comprehensions', steps: [
  T`Loop, then append, is so common that Python has a one-line version. Read it as: this **expression**, for each **item**, in the **list**.`,
  { c: T`prices = [10, 20, 30]
doubled = [p * 2 for p in prices]
print(doubled)` },
  T`Add an \`if\` at the end to keep only some items.`,
  { c: T`prices = [10, 20, 30]
print([p for p in prices if p > 15])
print([f"{p}.00" for p in prices if p != 20])` },
  T`It does nothing the loop cannot do. If the line gets hard to read, use the loop.`,
  { q: 'What does this print?', code: T`print([len(w) for w in ["hi", "hello", "yo"] if len(w) < 3])`, o: ['[2, 5, 2]', '[2, 2]', "['hi', 'yo']", '[5]'], a: 1, w: 'hello is filtered out. For the other two you asked for the length, not the word.' },
 ], task: { do: T`Some temperatures are in Fahrenheit, and the broken sensor reports -999. With one list comprehension, create \`celsius\`: skip every -999, and convert the rest with (f - 32) * 5 / 9, rounded to 1 decimal place.`,
  start: T`readings = [68, -999, 75.2, 50, -999, 32]

`, sol: T`readings = [68, -999, 75.2, 50, -999, 32]
celsius = [round((f - 32) * 5 / 9, 1) for f in readings if f != -999]
print(celsius)`,
  hints: ['Shape: [ do something with f   for f in readings   if f is fine ]', 'The first part is round((f - 32) * 5 / 9, 1).'],
  checks: [['celsius is 20, 24, 10, 0', T`assert need("celsius", list) == [20.0, 24.0, 10.0, 0.0], "celsius is %r." % g["celsius"]`], ['Uses a comprehension', T`assert uses("ListComp"), "Write it as [ ... for f in readings if ... ]."`], ['Works for other readings', T`r = rerun(readings=[-999, 212]); assert r.g["celsius"] == [100.0], "Got %r." % r.g["celsius"]`]] } },

{ id: 'c5', name: 'Dictionaries', steps: [
  T`A list finds things by position. A **dictionary** finds things by name. It holds pairs, a **key** and its **value**, in curly brackets.`,
  { c: T`stock = {"apple": 5, "pear": 2}
print(stock["apple"])
stock["fig"] = 9        # add
stock["pear"] = 1       # change
del stock["apple"]      # remove
print(stock)` },
  T`Asking for a key that is not there crashes with a KeyError. Check first with \`in\`, or use \`get\` with a fallback.`,
  { c: T`stock = {"apple": 5}
print("kiwi" in stock)
print(stock.get("kiwi", 0))` },
  T`Loop over both parts at once with \`.items()\`.`,
  { c: T`ages = {"Ana": 31, "Ben": 27}
for name, age in ages.items():
    print(f"{name} is {age}")` },
  { q: 'What does this print?', code: T`d = {"a": 1}
d["b"] = 2
d["a"] = 5
print(len(d), d["a"])`, o: ['3 5', '2 5', '3 1', '2 1'], a: 1, w: 'A key can only exist once. Setting "a" again replaces its value.' },
 ], task: { do: T`Work out what a basket costs. For each item in \`basket\`, multiply how many by its price and add it to \`total\`. If an item has no price, do not crash: add its name to the list \`missing\` instead.`,
  start: T`prices = {"tea": 2.5, "cake": 3.0, "juice": 1.8}
basket = {"tea": 2, "bagel": 1, "cake": 3}

`, sol: T`prices = {"tea": 2.5, "cake": 3.0, "juice": 1.8}
basket = {"tea": 2, "bagel": 1, "cake": 3}
total = 0
missing = []
for item, qty in basket.items():
    if item in prices:
        total += prices[item] * qty
    else:
        missing.append(item)
print(total, missing)`,
  hints: ['Loop over basket with .items() to get each name and quantity.', 'if item in prices: tells you whether it is safe to look the price up.'],
  checks: [['total is 14.0', T`assert near(need("total"), 14), "total is %r." % g["total"]`], ['missing is ["bagel"]', T`assert need("missing", list) == ["bagel"], "missing is %r." % g["missing"]`], ['Works for another basket', T`r = rerun(basket={"juice": 10, "pie": 1, "soup": 2}); assert near(r.g["total"], 18) and r.g["missing"] == ["pie", "soup"], "Got %r and %r." % (r.g["total"], r.g["missing"])`]] } },

{ id: 'c6', name: 'Counting with dictionaries', steps: [
  T`"How many of each?" is the question behind most data work. The pattern is an empty dictionary, a loop, and \`get\` with a fallback of 0.`,
  { c: T`counts = {}
for letter in "banana":
    counts[letter] = counts.get(letter, 0) + 1
print(counts)` },
  T`Read the middle line as: take the count so far, or 0 if this is the first one, add 1, and store it back. Run it, then use **Step through** to watch the dictionary fill up.`,
  T`To find the biggest, loop and remember the best one so far.`,
  { c: T`counts = {"b": 1, "a": 3, "n": 2}
best = ""
most = 0
for key, n in counts.items():
    if n > most:
        best = key
        most = n
print(best, most)` },
  { q: 'What does this print?', code: T`c = {}
for x in [1, 1, 2]:
    c[x] = c.get(x, 0) + 1
print(c[1])`, o: ['1', '2', '3', 'An error'], a: 1, w: 'The key is the number itself, and 1 appears twice.' },
 ], task: { do: T`Each log line says who spent how much. Build \`spent\`, a dictionary from name to the **total** they spent (a whole number). Then store the biggest spender's name in \`top\`.`,
  start: T`log = ["ana:20", "ben:35", "ana:25", "cy:10", "ben:5"]

`, sol: T`log = ["ana:20", "ben:35", "ana:25", "cy:10", "ben:5"]
spent = {}
for line in log:
    name, amount = line.split(":")
    spent[name] = spent.get(name, 0) + int(amount)
top = ""
most = 0
for name, amount in spent.items():
    if amount > most:
        top = name
        most = amount
print(spent, top)`,
  hints: ['Each line splits at ":" into two pieces: name, amount = line.split(":")', 'Same as counting, but add int(amount) instead of 1.', 'Then loop over spent.items() and remember the biggest so far.'],
  checks: [['spent has the right totals', T`assert need("spent", dict) == {"ana": 45, "ben": 40, "cy": 10}, "spent is %r." % g["spent"]`], ['top is ana', T`assert need("top") == "ana", "top is %r." % g["top"]`], ['Works for another log', T`r = rerun(log=["x:1", "y:5", "x:9"]); assert r.g["spent"] == {"x": 10, "y": 5} and r.g["top"] == "x", "Got %r and %r." % (r.g["spent"], r.g["top"])`]] } },
], boss: { id: 'b4', name: 'The Poll Phantom', sprite: 'ghost', line: 'Everyone voted. Nobody typed it the same way twice.',
  brief: T`Count a lunch vote. \`raw\` is one long messy string: random capitals, stray spaces, empty entries. Clean it and count the votes in a dictionary called \`counts\`, with lowercase names. Then print the number of valid votes, one line per food in the order each was first seen, with its share as a whole percentage, and the winner:
\`7 votes\`
\`pizza: 3 (43%)\`
\`tacos: 2 (29%)\`
\`sushi: 1 (14%)\`
\`ramen: 1 (14%)\`
\`Winner: pizza\`
If two foods tie for first place, print \`Winner: tie\` instead.`,
  start: T`raw = "  Pizza, tacos,PIZZA , sushi, Tacos, pizza ,, ramen"

`, sol: T`raw = "  Pizza, tacos,PIZZA , sushi, Tacos, pizza ,, ramen"
votes = [v.strip().lower() for v in raw.split(",")]
votes = [v for v in votes if v != ""]
counts = {}
for v in votes:
    counts[v] = counts.get(v, 0) + 1
print(f"{len(votes)} votes")
winner = ""
most = 0
for food, n in counts.items():
    print(f"{food}: {n} ({round(n / len(votes) * 100)}%)")
    if n > most:
        winner = food
        most = n
    elif n == most:
        winner = "tie"
print(f"Winner: {winner}")`,
  hints: ['Two jobs: first a clean list of votes, then the counting. Do not mix them. (Lessons: Cleaning up text, Counting with dictionaries)', 'A share is n / number of votes * 100, and round() with no second value gives a whole number.', 'A tie means some other food has the same count as the best one. What should happen when n equals the best so far?'],
  checks: [['counts is right', T`assert need("counts", dict) == {"pizza": 3, "tacos": 2, "sushi": 1, "ramen": 1}, "counts is %r." % g["counts"]`], ['Prints the number of votes', T`assert lines and lines[0] == "7 votes", "First line: %s" % (lines[:1] or "nothing")`], ['One line per food, with shares', T`w = ["pizza: 3 (43%)", "tacos: 2 (29%)", "sushi: 1 (14%)", "ramen: 1 (14%)"]; assert lines[1:5] == w, "Expected %s, got %s" % (w, lines[1:5])`], ['Names the winner', T`assert lines[-1:] == ["Winner: pizza"], "Last line: %s" % lines[-1:]`], ['Spots a tie, and a tie that gets broken', T`
r = rerun(raw="A, b, B ,a, c"); assert r.lines[-1:] == ["Winner: tie"], "a and b both have 2 votes. Got %s" % r.lines[-1:]
r = rerun(raw="a,b,c,c"); assert r.lines[-1:] == ["Winner: c"], "a, b, c, c is won by c. Got %s" % r.lines[-1:]`]] } });

WORLDS.push({ id: 'functions', day: 2, name: 'Functions', blurb: 'Build your own tools and reuse them.', items: [
{ id: 'f1', name: 'Your own functions', steps: [
  T`A **function** is a named set of instructions. \`def\` creates it. Nothing happens until you **call** it by writing its name with brackets.`,
  { c: T`def greet(name):
    print(f"Hello {name}")

greet("Ana")
greet("Ben")` },
  T`\`name\` is a **parameter**: a slot filled in by each call. Most functions should not print. They should \`return\` an answer, so the rest of the program can use it.`,
  { c: T`def double(n):
    return n * 2

answer = double(5) + double(1)
print(answer)` },
  T`\`return\` also ends the function at once. Anything below it is skipped.`,
  { q: 'What does this print?', code: T`def add(a, b):
    a + b

print(add(2, 3))`, o: ['5', 'None', 'An error', 'a + b'], a: 1, w: 'It worked out 5 and threw it away. With no return, a function gives back None.' },
 ], task: { do: T`Write a function \`minutes(hours, mins)\` that **returns** the total number of minutes. So \`minutes(2, 15)\` gives 135. Then print the result of \`minutes(1, 30)\`.`,
  start: T``, sol: T`def minutes(hours, mins):
    return hours * 60 + mins

print(minutes(1, 30))`,
  hints: ['def minutes(hours, mins): and then one indented line that starts with return.', 'Call it below, with no indentation: print(minutes(1, 30))'],
  checks: [['minutes(2, 15) returns 135', T`expect("minutes", (2, 15), 135)`], ['minutes(0, 0) and minutes(10, 5) work', T`expect("minutes", (0, 0), 0); expect("minutes", (10, 5), 605)`], ['Prints 90', T`assert lines == ["90"], "Printed: %s" % lines`]] } },

{ id: 'f2', name: 'Default values', steps: [
  T`Give a parameter a default and it becomes optional.`,
  { c: T`def ticket(age, price=12):
    if age < 16:
        return price / 2
    return price

print(ticket(30))
print(ticket(30, 20))
print(ticket(10, price=8))` },
  T`Naming the input, as in \`price=8\`, makes a call easier to read and lets you skip the ones in between. You will see this all over pandas and matplotlib.`,
  T`Notice there is no \`else\` above. If the first return runs, the function is already over.`,
  { q: 'What does this print?', code: T`def f(a, b=10, c=1):
    return a + b * c

print(f(5, c=2))`, o: ['25', '7', '15', '11'], a: 0, w: 'b keeps its default of 10 and c is 2. So 5 + 10 * 2.' },
 ], task: { do: T`Write \`split_bill(total, people=2, tip=0)\`. The tip is a percentage added to the total first. Return what each person pays, rounded to 2 decimal places. \`split_bill(100)\` is 50.0 and \`split_bill(90, 3, 10)\` is 33.0.`,
  start: T``, sol: T`def split_bill(total, people=2, tip=0):
    with_tip = total + total * tip / 100
    return round(with_tip / people, 2)

print(split_bill(100))
print(split_bill(90, 3, 10))`,
  hints: ['Two steps inside: work out the total with the tip, then divide by the people.', 'A 10 percent tip on total is total * 10 / 100.'],
  checks: [['split_bill(100) returns 50.0', T`expect("split_bill", (100,), 50.0)`], ['split_bill(90, 3, 10) returns 33.0', T`expect("split_bill", (90, 3, 10), 33.0)`], ['tip can be given by name', T`expect("split_bill", (50,), 30.0, tip=20)`], ['Rounds to 2 places', T`expect("split_bill", (100, 3), 33.33)`]] } },

{ id: 'f3', name: 'Global variables', steps: [
  T`A variable made inside a function lives only inside it. This is called **local**. When the function ends, it is gone.`,
  { c: T`def make():
    secret = 42
    print("inside:", secret)

make()
print(secret)` },
  T`That crashed on purpose. A variable made outside every function is **global**. Functions can read it, but giving it a new value inside makes a separate local one, unless you say \`global\`.`,
  { c: T`score = 0

def add_wrong():
    score = 10

def add_right():
    global score
    score += 10

add_wrong()
print(score)
add_right()
print(score)` },
  T`Use \`global\` rarely. When anything can change a variable, bugs are hard to trace. Passing values in and returning them out is nearly always better.`,
  { q: 'What does this print?', code: T`x = 1
def change():
    x = 99
change()
print(x)`, o: ['1', '99', 'An error', 'None'], a: 0, w: 'The x inside change is a different, local variable. The global x never moved.' },
 ], task: { do: T`This game is broken: losing a life crashes. Fix \`lose_life\` so it changes the global \`lives\`, but never below 0. Then write \`status(n)\` with **no** global: it returns \`"alive"\` if n is above 0, and \`"out"\` if not.`,
  start: T`lives = 2

def lose_life():
    lives = lives - 1

lose_life()
print(lives)
`, sol: T`lives = 2

def lose_life():
    global lives
    if lives > 0:
        lives = lives - 1

def status(n):
    if n > 0:
        return "alive"
    return "out"

lose_life()
print(lives)
print(status(lives))`,
  hints: ['The first line inside lose_life should be global lives.', 'To stop at 0, only subtract when lives is above 0.', 'status takes a number in and returns text. It does not touch lives at all.'],
  checks: [['One lost life leaves 1', T`assert need("lives") == 1, "lives is %r after one call." % g["lives"]`], ['lives never drops below 0', T`
for _ in range(4): call("lose_life")
assert g["lose_life"].__globals__["lives"] == 0, "After 5 lost lives, lives is %r." % g["lose_life"].__globals__["lives"]`], ['status works', T`expect("status", (3,), "alive"); expect("status", (0,), "out")`], ['status does not use global', T`assert src.count("global") == 1, "Only lose_life needs global."`]] } },

{ id: 'f4', name: 'Surviving errors', steps: [
  T`Some errors are not your fault. A person types "ten" where you wanted 10. \`try\` runs risky lines, and \`except\` takes over if one of them fails.`,
  { c: T`try:
    n = int("ten")
    print("got", n)
except ValueError:
    print("That is not a number")
print("Still running")` },
  T`Name the error you expect, such as \`ValueError\`. A bare \`except:\` hides real bugs from you, like a misspelt variable.`,
  T`\`None\` is Python's "no value". It is a handy thing to return when there is no answer. Test for it with \`is None\`.`,
  { c: T`def find(name, people):
    if name in people:
        return people[name]
    return None

age = find("Zed", {"Ana": 31})
if age is None:
    print("Not found")` },
  { q: 'What does this print?', code: T`try:
    print("A")
    x = 1 / 0
    print("B")
except ZeroDivisionError:
    print("C")`, o: ['A B C', 'A C', 'C', 'A'], a: 1, w: 'A prints, then the division fails and jumps straight to except. B is skipped.' },
 ], task: { do: T`Write \`to_number(text)\`. It returns the text as a float, ignoring spaces and thousands commas, so \`" 1,200.5 "\` gives 1200.5. If it is not a number, it returns \`None\`. Then use it to add up \`values\` into \`total\`, skipping the bad ones.`,
  start: T`values = ["10", " 1,200.5 ", "n/a", "", "4.5"]

`, sol: T`values = ["10", " 1,200.5 ", "n/a", "", "4.5"]

def to_number(text):
    try:
        return float(text.strip().replace(",", ""))
    except ValueError:
        return None

total = 0
for v in values:
    n = to_number(v)
    if n is not None:
        total += n
print(total)`,
  hints: ['Clean the text with strip() and replace(), then call float() inside a try.', 'float("") fails with a ValueError too, so the empty string takes care of itself.', 'In the loop, save the result and only add it when it is not None.'],
  checks: [['Handles " 1,200.5 "', T`expect("to_number", (" 1,200.5 ",), 1200.5)`], ['Returns None for bad text', T`
for t in ("n/a", "", "12 apples"):
    assert call("to_number", t) is None, "to_number(%r) returned %r." % (t, call("to_number", t))`], ['Zero is a real number', T`expect("to_number", ("0",), 0.0)`], ['total is 1215.0', T`assert near(need("total"), 1215), "total is %r." % g["total"]`]] } },

{ id: 'f5', name: 'Functions working together', steps: [
  T`Big problems become easy when each function does one small job. Functions can take and return lists and dictionaries, and call each other.`,
  { c: T`def average(nums):
    return sum(nums) / len(nums)

def report(name, nums):
    return f"{name}: {average(nums):.1f}"

print(report("Ana", [70, 80, 75]))` },
  T`Think about the odd cases. \`average([])\` divides by zero. Deal with those at the top and return early.`,
  { c: T`def average(nums):
    if len(nums) == 0:
        return 0
    return sum(nums) / len(nums)

print(average([]))
print(average([4, 6]))` },
  T`\`import\` brings in functions other people wrote. Python ships with many.`,
  { c: T`import random
print(random.choice(["rock", "paper", "scissors"]))
print(random.randint(1, 6))` },
  { q: 'What does this print?', code: T`def a(x):
    return x + 1

def b(x):
    return a(x) * a(x)

print(b(2))`, o: ['4', '6', '9', '5'], a: 2, w: 'a(2) is 3, and 3 * 3 is 9.' },
 ], task: { do: T`Write two functions. \`average(nums)\` returns the average, or 0 for an empty list. \`best_student(results)\` takes a dictionary of name to list of marks, uses \`average\`, and returns the name with the highest average. For an empty dictionary it returns \`None\`.`,
  start: T`results = {"Ana": [70, 80], "Ben": [90, 95, 85], "Cy": []}

`, sol: T`results = {"Ana": [70, 80], "Ben": [90, 95, 85], "Cy": []}

def average(nums):
    if len(nums) == 0:
        return 0
    return sum(nums) / len(nums)

def best_student(results):
    best = None
    top = -1
    for name, marks in results.items():
        if average(marks) > top:
            best = name
            top = average(marks)
    return best

print(best_student(results))`,
  hints: ['Write average first and test it alone in the terminal.', 'best_student is the "remember the best so far" pattern. Start best at None.', 'If your best score so far starts at -1, even an average of 0 can win.'],
  checks: [['average works, even when empty', T`
assert near(call("average", [90, 95, 85]), 90), "average([90, 95, 85]) returned %r." % call("average", [90, 95, 85])
assert call("average", []) == 0, "average([]) returned %r." % call("average", [])`], ['best_student finds Ben', T`expect("best_student", ({"Ana": [70, 80], "Ben": [90, 95, 85], "Cy": []},), "Ben")`], ['It ranks by average, not by total', T`expect("best_student", ({"Lots": [50, 50, 50, 50], "Few": [60]},), "Few")`], ['An empty dictionary gives None', T`assert call("best_student", {}) is None`]] } },
], boss: { id: 'b5', name: 'The Stockroom Golem', sprite: 'golem', line: 'I guard ten thousand crates. Your code will count them all, or be crushed by the ones it forgot.',
  brief: T`Build the stockroom as three functions. The tests call them directly with their own data.
\`parse_order(text)\` turns \`"Apple:3, pear:x, FIG:2"\` into \`{"apple": 3, "fig": 2}\`. Names are lowercase with no spaces. Skip any entry whose amount is not a whole number above 0, or that has no colon. If an item appears twice, add the amounts.
\`remove_item(stock, name, qty)\` takes items out of the \`stock\` dictionary and returns \`True\`. If there is not enough, or no such item, it changes nothing and returns \`False\`. An item that reaches 0 is deleted.
\`fulfil(stock, text)\` parses the order, removes each item, and returns a list of the names that could **not** be supplied.`,
  start: T`stock = {"apple": 5, "fig": 1, "pear": 4}

# parse_order, remove_item, fulfil


# Try it out:
# print(fulfil(stock, "apple:2, fig:3"))
# print(stock)
`, sol: T`stock = {"apple": 5, "fig": 1, "pear": 4}

def parse_order(text):
    order = {}
    for part in text.split(","):
        pieces = part.split(":")
        if len(pieces) != 2:
            continue
        name = pieces[0].strip().lower()
        try:
            qty = int(pieces[1])
        except ValueError:
            continue
        if qty > 0:
            order[name] = order.get(name, 0) + qty
    return order

def remove_item(stock, name, qty):
    if stock.get(name, 0) < qty:
        return False
    stock[name] -= qty
    if stock[name] == 0:
        del stock[name]
    return True

def fulfil(stock, text):
    failed = []
    for name, qty in parse_order(text).items():
        if not remove_item(stock, name, qty):
            failed.append(name)
    return failed

print(fulfil(stock, "apple:2, fig:3"))
print(stock)`,
  hints: ['Build and test one function at a time. After a run, the terminal knows your functions, so try parse_order("a:1, b") at the >>> prompt.', 'In parse_order, continue is a clean way to skip a bad entry. (Lessons: break and continue, Surviving errors)', 'In remove_item, check everything that could go wrong first and return False. Only then change the stock. stock.get(name, 0) covers a missing item.'],
  checks: [['parse_order reads a clean order', T`expect("parse_order", ("apple:3, fig:2",), {"apple": 3, "fig": 2})`], ['parse_order copes with messy orders', T`
expect("parse_order", ("Apple:3, pear:x, FIG:2",), {"apple": 3, "fig": 2})
expect("parse_order", ("kiwi, , plum: -2, nut:0, fig : 1, fig:4",), {"fig": 5})`], ['remove_item takes stock out', T`
s = {"apple": 5, "fig": 1}
assert call("remove_item", s, "apple", 2) is True and s == {"apple": 3, "fig": 1}, "After removing 2 of 5 apples the stock is %r." % s
assert call("remove_item", s, "fig", 1) is True and s == {"apple": 3}, "fig reached 0 and should be gone. Stock: %r." % s`], ['remove_item refuses the impossible', T`
s = {"apple": 5}
assert call("remove_item", s, "apple", 9) is False and s == {"apple": 5}, "Asked for 9 of 5. Stock is now %r." % s
assert call("remove_item", s, "melon", 1) is False and s == {"apple": 5}, "There is no melon. Stock is now %r." % s`], ['fulfil uses both and reports failures', T`
s = {"apple": 5, "fig": 1, "pear": 4}
f = call("fulfil", s, "apple:2, FIG:3, pear:4, kiwi:1, junk")
assert f == ["fig", "kiwi"], "It should fail on fig and kiwi, but returned %r." % f
assert s == {"apple": 3, "fig": 1}, "The stock should end as apple 3 and fig 1, but is %r." % s`]] } });
