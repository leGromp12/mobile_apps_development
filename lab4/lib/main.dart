import 'dart:async';
import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() => runApp(const RhythmApp());

String day(DateTime d) => d.toIso8601String().substring(0, 10);
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];

class RhythmApp extends StatelessWidget {
  const RhythmApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
    debugShowCheckedModeBanner: false,
    title: 'Ритм',
    theme: ThemeData(useMaterial3: true, colorSchemeSeed: Colors.teal),
    home: const Dashboard(),
  );
}

class Dashboard extends StatefulWidget {
  const Dashboard({super.key});

  @override
  State<Dashboard> createState() => _DashboardState();
}

class _DashboardState extends State<Dashboard> {
  final prefs = SharedPreferencesAsync();
  Map<String, List<String>> habits = {};
  int tab = 0;
  bool ready = false, saving = false;
  String today = day(DateTime.now());
  String? loadError;
  Timer? clock;

  @override
  void initState() {
    super.initState();
    load();
    clock = Timer.periodic(const Duration(seconds: 10), (_) {
      final now = day(DateTime.now());
      if (now != today) setState(() => today = now);
    });
  }

  @override
  void dispose() {
    clock?.cancel();
    super.dispose();
  }

  Future<void> load() async {
    try {
      final raw = await prefs.getString('rhythm.v1');
      final data = raw == null
          ? <String, List<String>>{
              'Прочитати 10 сторінок': [],
              'Вийти на прогулянку': [],
            }
          : (jsonDecode(raw) as Map<String, dynamic>).map(
              (k, v) => MapEntry(k, List<String>.from(v as List)),
            );

      if (mounted) {
        setState(() {
          habits = data;
          ready = true;
          loadError = null;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() => loadError = 'Не вдалося прочитати записи.');
      }
    }
  }

  Future<void> save(Map<String, List<String>> next) async {
    if (saving) return;
    setState(() => saving = true);

    try {
      await prefs.setString('rhythm.v1', jsonEncode(next));
      if (mounted) setState(() => habits = next);
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Не вдалося зберегти. Спробуй ще раз.')),
        );
      }
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  Future<void> add() async {
    final name = await Navigator.push<String>(
      context,
      MaterialPageRoute(
        builder: (_) => NewHabit(existing: habits.keys.toSet()),
      ),
    );
    if (mounted && name != null) await save({...habits, name: []});
  }

  void toggle(String name) {
    final date = day(DateTime.now());
    final dates = [...habits[name]!];
    if (!dates.remove(date)) dates.add(date);
    today = date;
    save({...habits, name: dates});
  }

  int count(String date) => habits.values.where((v) => v.contains(date)).length;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final now = DateTime.parse(today);
    final n = count(today);
    final dates = List.generate(
      7,
      (i) => DateTime(now.year, now.month, now.day - 6 + i),
    );

    return Scaffold(
      appBar: AppBar(
        title: Text(tab == 0 ? 'Ритм · Сьогодні' : 'Останні 7 днів'),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: tab,
        onDestinationSelected: (v) => setState(() => tab = v),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.check_circle_outline),
            label: 'Сьогодні',
          ),
          NavigationDestination(
            icon: Icon(Icons.bar_chart),
            label: 'Статистика',
          ),
        ],
      ),
      floatingActionButton: ready && tab == 0
          ? FloatingActionButton.extended(
              onPressed: saving ? null : add,
              icon: const Icon(Icons.add),
              label: const Text('Звичка'),
            )
          : null,
      body: !ready
          ? Center(
              child: loadError == null
                  ? const CircularProgressIndicator()
                  : TextButton(
                      onPressed: load,
                      child: Text('$loadError Повторити'),
                    ),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 96),
              children: [
                Card(
                  color: colors.primaryContainer,
                  child: Padding(
                    padding: const EdgeInsets.all(22),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          tab == 0 ? 'Мій день' : 'За тиждень',
                          style: Theme.of(context).textTheme.headlineMedium,
                        ),
                        const SizedBox(height: 8),
                        Text(
                          tab == 0
                              ? 'Виконано: $n із ${habits.length}'
                              : 'Усього виконань: ${dates.fold<int>(0, (sum, d) => sum + count(day(d)))}',
                        ),
                        if (tab == 0) ...[
                          const SizedBox(height: 12),
                          LinearProgressIndicator(
                            value: habits.isEmpty ? 0.0 : n / habits.length,
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                if (tab == 0)
                  for (final name in habits.keys)
                    Card(
                      child: CheckboxListTile(
                        title: Text(name),
                        value: habits[name]!.contains(today),
                        onChanged: saving ? null : (_) => toggle(name),
                      ),
                    )
                else
                  for (final d in dates.reversed)
                    ListTile(
                      leading: CircleAvatar(
                        child: Text(weekdays[d.weekday - 1]),
                      ),
                      title: Text(
                        day(d) == today
                            ? 'Сьогодні'
                            : '${d.day}.${d.month.toString().padLeft(2, '0')}',
                      ),
                      trailing: Text('Виконано: ${count(day(d))}'),
                    ),
              ],
            ),
    );
  }
}

class NewHabit extends StatefulWidget {
  final Set<String> existing;
  const NewHabit({super.key, required this.existing});

  @override
  State<NewHabit> createState() => _NewHabitState();
}

class _NewHabitState extends State<NewHabit> {
  String name = '';
  String? error;

  void submit() {
    final text = name.trim();
    if (text.isEmpty ||
        widget.existing.any((v) => v.toLowerCase() == text.toLowerCase())) {
      setState(
        () => error = text.isEmpty ? 'Введи назву.' : 'Така звичка вже є.',
      );
      return;
    }
    Navigator.pop(context, text);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Нова звичка')),
    body: ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const Text('Обери одну дію, яку хочеш повторювати щодня.'),
        const SizedBox(height: 16),
        TextField(
          autofocus: true,
          maxLength: 60,
          decoration: InputDecoration(
            labelText: 'Назва',
            hintText: 'Наприклад, вивчити 5 слів',
            border: const OutlineInputBorder(),
            errorText: error,
          ),
          onChanged: (v) => setState(() {
            name = v;
            error = null;
          }),
          onSubmitted: (_) => submit(),
        ),
        FilledButton.icon(
          onPressed: submit,
          icon: const Icon(Icons.add),
          label: const Text('Додати звичку'),
        ),
      ],
    ),
  );
}
