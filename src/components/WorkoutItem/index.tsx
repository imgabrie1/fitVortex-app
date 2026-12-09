import { themas } from "@/global/themes";
import { memo, useState } from "react";
import { Image, TouchableOpacity, View } from "react-native";
import ItemOptionsMenu from "../ItemOptionsMenu";
import AppText from "../AppText";
import { styles } from "./styles";
import CustomAlertOneOption from "../AlertOneOptions";
import { PreviousExerciseNote } from "@/contexts/User/interface";

interface WorkoutItemProps {
  item: any;
  microCycleName?: string;
  drag: () => void;
  isActive: boolean;
  onAddExercise: (workoutName: string) => void;
  onEditWorkout: (item: any) => void;
  onDeleteWorkout: (item: any) => void;
  onRegisterWorkout: (workout: any) => void;
  onSkipWorkout: (workout: any) => void;
}

const WorkoutItem = memo(
  ({
    item,
    microCycleName,
    drag,
    isActive,
    onAddExercise,
    onEditWorkout,
    onDeleteWorkout,
    onRegisterWorkout,
  }: WorkoutItemProps) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const [openModal, setOpenModal] = useState(false);

    const workoutName = item.workout.name;
    const workoutExercises = item.workout?.workoutExercises ?? [];
    const sets = Array.isArray(item.sets) ? item.sets : [];
    const isSkipped = item.isSkipped;
    const hasSets = sets.length > 0;

    const cycleItemNotesMap: Record<string, string> = item.notesMap ?? {};
    const previousNotesMap: Record<string, PreviousExerciseNote[]> =
      item.previousNotesMap ?? {};

    const handleCardPress = () => {
      if (isSkipped) {
        setOpenModal(true);
        return;
      }

      if (hasSets) {
        setIsExpanded((prev) => !prev);
        return;
      }

      if (workoutExercises.length === 0) {
        onAddExercise(workoutName);
        return;
      }

      onRegisterWorkout(item);
    };

    const groupSetsByExercise = (sets: any[] = []) => {
      return sets.reduce<Record<string, any[]>>((acc, s) => {
        const exId = s?.exercise?.id ?? "unknown";
        if (!acc[exId]) acc[exId] = [];
        acc[exId].push(s);
        return acc;
      }, {});
    };

    const toNumber = (v?: string | number | null) => {
      if (v == null) return 0;
      const n = typeof v === "number" ? v : Number.parseFloat(String(v));
      return Number.isFinite(n) ? n : 0;
    };

    const setsByExercise = groupSetsByExercise(sets);

    const getExercisePosition = (exerciseId: string) => {
      const workoutExercise = workoutExercises.find(
        (we: any) => we.exercise.id === exerciseId,
      );
      return workoutExercise?.position ?? 0;
    };

    const sortedSetsByExercise = Object.entries(setsByExercise).sort(
      ([exIdA], [exIdB]) => {
        const posA = getExercisePosition(exIdA);
        const posB = getExercisePosition(exIdB);
        return posA - posB;
      },
    );

    const getBlockBackgroundColor = () => {
      if (hasSets && !isSkipped) {
        return themas.Colors.primary;
      }
      if (isSkipped) {
        return themas.Colors.red;
      }
      return themas.Colors.blocks;
    };

    return (
      <>
        <TouchableOpacity
          onLongPress={drag}
          disabled={isActive}
          onPress={handleCardPress}
          style={[
            styles.blocks,
            {
              marginTop: 12,
              backgroundColor: getBlockBackgroundColor(),
            },
          ]}
        >
          <View style={styles.infoWorkoutWrap}>
            <View style={styles.nameAndMenuWrap}>
              <AppText style={styles.name}>{workoutName}</AppText>

              <ItemOptionsMenu
                onAddExercise={() => onAddExercise(item.workout.name)}
                onEdit={() => onEditWorkout(item)}
                onDelete={() => onDeleteWorkout(item)}
              />
            </View>
            <AppText style={styles.info}>
              Exercícios no treino: {workoutExercises.length}
            </AppText>
          </View>

          {isExpanded && hasSets && !isSkipped && (
            <View style={styles.setsWrapp}>
              <View style={styles.setsBorder}>
                <AppText style={[styles.info, { fontWeight: "600" }]}>
                  Séries registradas:
                </AppText>
              </View>

              <View style={styles.exercisesContainer}>
                {sortedSetsByExercise.map(([exId, arr]) => {
                  const exName = arr[0]?.exercise?.name ?? "Exercício";
                  const exImage = arr[0]?.exercise?.imageURL;

                  const workoutExerciseNotes = cycleItemNotesMap[exId] ?? null;
                  const pastExerciseNotes = previousNotesMap[exId] ?? [];

                  return (
                    <View key={exId} style={styles.exerciseItem}>
                      {exImage && (
                        <Image
                          source={{ uri: exImage }}
                          style={styles.exerciseImage}
                          resizeMode="cover"
                          fadeDuration={0}
                        />
                      )}

                      <View style={styles.infoWorkoutWrapp}>
                        <AppText style={styles.exerciseName}>{exName}</AppText>
                        {pastExerciseNotes.map((pn, idx) => (
                          <AppText
                            key={`${pn.microCycleId}-${idx}`}
                            style={styles.notes}
                          >
                            {pn.microCycleName}: {pn.notes}
                          </AppText>
                        ))}
                        {workoutExerciseNotes ? (
                          <AppText style={styles.notes}>
                            {microCycleName || "Atual"}:{" "}
                            {workoutExerciseNotes}
                          </AppText>
                        ) : null}

                        <View style={styles.setsContainer}>
                          {arr
                            .slice()
                            .sort(
                              (a, b) =>
                                new Date(a.createdAt).getTime() -
                                new Date(b.createdAt).getTime(),
                            )
                            .map((s: any, index: number) => {
                              const weight = toNumber(s.weight);
                              const formattedWeight =
                                weight % 1 === 0
                                  ? weight.toString()
                                  : weight.toFixed(2).replace(/\.?0+$/, "");

                              let seriesLabel = `Série ${index + 1}`;
                              if (s.side && s.side !== "both") {
                                const sortedArr = arr
                                  .slice()
                                  .sort(
                                    (a, b) =>
                                      new Date(a.createdAt).getTime() -
                                      new Date(b.createdAt).getTime(),
                                  );
                                const sideIndex = sortedArr
                                  .filter((set: any) => set.side === s.side)
                                  .findIndex((set: any) => set.id === s.id);
                                const realIndex =
                                  (sideIndex >= 0 ? sideIndex : 0) + 1;
                                const sideLabel =
                                  s.side === "right" ? "(D)" : "(E)";
                                seriesLabel = `Série ${realIndex} ${sideLabel}`;
                              }

                              return (
                                <View key={s.id} style={styles.setItem}>
                                  <AppText style={[styles.setInfo, styles.set]}>
                                    {seriesLabel}
                                  </AppText>
                                  <AppText style={styles.setInfo}>
                                    {s.reps ?? "—"} reps
                                  </AppText>
                                  <AppText style={styles.setInfo}>
                                    {formattedWeight} kg
                                  </AppText>
                                </View>
                              );
                            })}
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          )}
        </TouchableOpacity>

        <CustomAlertOneOption
          visible={openModal}
          onClose={() => setOpenModal(false)}
          title="Treino Pulado"
          message="Este treino foi marcado como pulado neste microciclo."
        />
      </>
    );
  },
);

export default WorkoutItem;
