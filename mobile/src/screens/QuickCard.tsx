// Tek dokunuşla öğün girişi: plandaki, dünkü, her zamanki ya da yaklaşık boy
import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  Data, MEALS, Meal, QUICK_SIZES, applyQuickMeal, fmt, mealTotals, missingMeals, quickMeals, roughMeals, suggestMeal, undoQuickMeal,
} from '../data';
import { Btn, Card, Segmented, styles as ui, useTheme } from '../ui';

export default function QuickCard({ data, dayKey, commit }: { data: Data; dayKey: string; commit: (d: Data, msg?: string) => void }) {
  const c = useTheme();
  const [sel, setSel] = useState<Meal | null>(null);
  const [size, setSize] = useState(1);
  const [undo, setUndo] = useState<{ ids: string[]; text: string } | null>(null);
  useEffect(() => { setSel(null); setUndo(null); }, [dayKey]);
  const meal = sel ?? suggestMeal(data, dayKey);
  const day = data.days[dayKey];
  const eaten = day ? mealTotals(day, meal) : 0;
  const others = missingMeals(data, dayKey).filter((m) => m !== meal);
  const canUndo = undo && day?.food.some((e) => undo.ids.includes(e.id));
  const add = (id: string) => {
    const r = applyQuickMeal(data, dayKey, meal, id, size);
    if (!r.ids.length) return;
    const text = `${MEALS[meal]} eklendi: ${fmt(r.cal)} kcal`;
    setUndo({ ids: r.ids, text });
    setSel(null);
    setSize(1);
    commit(r.data, text);
  };
  const opts = eaten ? [] : quickMeals(data, dayKey, meal);
  return (
    <Card title={eaten ? `${MEALS[meal]} girildi · ${fmt(eaten)} kcal` : `${MEALS[meal]}: ne yedin?`}>
      {canUndo && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <Text style={{ color: c.text, flex: 1 }}>{undo.text}</Text>
          <Btn kind="ghost" label="Geri al" onPress={() => { commit(undoQuickMeal(data, dayKey, undo.ids), 'Geri alındı'); setUndo(null); }} />
        </View>
      )}
      {opts.length > 0 && <Segmented options={QUICK_SIZES} value={size} onChange={setSize} />}
      {opts.map((o) => (
        <Pressable key={o.id} accessibilityRole="button" onPress={() => add(o.id)}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: c.leafSoft, opacity: pressed ? 0.75 : 1 })}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.leaf, fontWeight: '700' }}>{o.label}</Text>
            <Text style={{ color: c.muted, fontSize: 13 }} numberOfLines={2}>{o.detail}</Text>
          </View>
          <Text style={{ color: c.text, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{fmt(o.cal * size)}</Text>
        </Pressable>
      ))}
      {!eaten && (
        <>
          <Text style={{ color: c.muted, fontSize: 13 }}>Ayrıntı yazmadan, yaklaşık</Text>
          <View style={ui.row}>
            {roughMeals(meal).map((o) => <Btn key={o.id} kind="ghost" label={o.label} sub={`~${fmt(o.cal)} kcal`} onPress={() => add(o.id)} style={{ flex: 1 }} />)}
          </View>
        </>
      )}
      {others.length > 0 && (
        <View style={[ui.chips, { alignItems: 'center' }]}>
          <Text style={{ color: c.muted, fontSize: 13 }}>Girilmedi:</Text>
          {others.map((m) => <Btn key={m} kind="ghost" label={MEALS[m]} onPress={() => setSel(m)} />)}
        </View>
      )}
    </Card>
  );
}
