import React, { useContext, useState, useEffect, useRef } from "react";
import {
  View,
  Image,
  TextInput,
  TouchableOpacity,
  Alert,
  Modal,
  ScrollView,
} from "react-native";
import { Controller } from "react-hook-form";
import DraggableFlatList, {
  RenderItemParams,
  ScaleDecorator,
} from "react-native-draggable-flatlist";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Button } from "@/components/Button";
import AppText from "@/components/AppText";
import { styles } from "./styles";
import { themas } from "@/global/themes";
import { UserContext } from "@/contexts/User/UserContext";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import ExerciseOptionsMenu from "@/components/ExerciseOptionsMenu";
import CustomAlertTwoOptions from "@/components/AlertTwoOptions";
import ExerciseSelector from "@/components/ExerciseSelector";
import AddExerciseForm from "@/components/AddExerciseForm";
import { Exercise, PreviousExerciseNote } from "@/contexts/User/interface";
import BackAndTitle from "@/components/BackAndTitle";

interface RegisterWorkoutFormProps {
  workout: any;
  control: any;
  errors: any;
  fields: any[];
  move?: (from: number, to: number) => void;
  handleSubmit: any;
  onSubmit: any;
  isEditMode?: boolean;
  cycleItemId: string;
  previousWorkoutValues?: any;
  setValue: any;
  getValues: any;
  microId: string;
  onSkipSuccess?: () => void;
  workoutId: string;
  updateExerciseUnilateral: (
    workoutId: string,
    exercises: {
      exerciseId: string;
      targetSets: number;
      is_unilateral: boolean;
    }[],
  ) => Promise<any>;
  onRemoveExercise: (exerciseId: string) => Promise<void>;
  onReplaceExercise: (
    oldExerciseId: string,
    newExercise: {
      exerciseId: string;
      targetSets: number;
      is_unilateral: boolean;
    },
  ) => Promise<void>;
  onReorderExercises: (orderedExerciseIds: string[]) => Promise<void>;
  onSaveExerciseNote?: (exerciseId: string, notes: string) => Promise<void>;
  previousNotesMap?: Record<string, PreviousExerciseNote[]>;
  workoutName?: string | null;
  workoutImageUrl?: string | null;
  onBack?: () => void;
}

export const RegisterWorkoutForm = ({
  workout,
  control,
  errors,
  fields,
  move,
  handleSubmit,
  onSubmit,
  isEditMode = false,
  cycleItemId,
  previousWorkoutValues,
  setValue,
  getValues,
  microId,
  onSkipSuccess,
  workoutId,
  updateExerciseUnilateral,
  onRemoveExercise,
  onReplaceExercise,
  onReorderExercises,
  onSaveExerciseNote,
  previousNotesMap,
  workoutName,
  workoutImageUrl,
  onBack,
}: RegisterWorkoutFormProps) => {
  const { loadingForm, setActiveWorkout, activeWorkout, skipWorkout } =
    useContext(UserContext);

  const [expandedExercises, setExpandedExercises] = useState<Set<string>>(
    new Set(),
  );
  const [completedSets, setCompletedSets] = useState<Set<string>>(new Set());
  const [isLoaded, setIsLoaded] = useState(false);
  const [workingOut, setWorkingOut] = useState(false);
  const prevCompletedSetsRef = useRef<Set<string>>(new Set());
  const autoAdvancedRef = useRef<Set<string>>(new Set());
  const [storedPreviousValues, setStoredPreviousValues] = useState<any>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  const [showVolumeModal, setShowVolumeModal] = useState(false);
  const [selectedSetData, setSelectedSetData] = useState<{
    exerciseId: string;
    setIndex: number;
    weight: number;
    reps: number;
  } | null>(null);
  const [simulatedWeight, setSimulatedWeight] = useState<number>(0);
  const [simulatedReps, setSimulatedReps] = useState<number>(0);

  const [removeAlertVisible, setRemoveAlertVisible] = useState(false);
  const [historyNotesModal, setHistoryNotesModal] = useState<{
    exerciseName: string;
    notes: PreviousExerciseNote[];
  } | null>(null);
  const [exerciseToRemove, setExerciseToRemove] = useState<string | null>(null);
  const [showReplaceSelector, setShowReplaceSelector] = useState(false);
  const [showReplaceForm, setShowReplaceForm] = useState(false);
  const [exerciseToReplace, setExerciseToReplace] = useState<string | null>(
    null,
  );
  const [selectedReplacement, setSelectedReplacement] =
    useState<Exercise | null>(null);
  const [replacementTargetSets, setReplacementTargetSets] = useState<number>(3);

  const [unilateralOverrides, setUnilateralOverrides] = useState<
    Record<string, boolean>
  >(() => {
    const workoutData = workout.workout || workout;
    const initial: Record<string, boolean> = {};
    (workoutData.workoutExercises || []).forEach((we: any) => {
      const id = we.exercise?.id;
      if (id !== undefined) {
        initial[id] =
          typeof we.is_unilateral === "boolean"
            ? we.is_unilateral
            : (we.exercise?.default_unilateral ?? false);
      }
    });
    return initial;
  });
  const originalUnilateralRef =
    useRef<Record<string, boolean>>(unilateralOverrides);

  const workoutData = workout.workout || workout;

  const calculateVolume = (weight: number, reps: number) => {
    return weight * reps;
  };

  const getVolumeStatus = (originalVolume: number, newVolume: number) => {
    if (newVolume > originalVolume) return "increase";
    if (newVolume === originalVolume) return "equal";
    return "decrease";
  };

  const getPercentageChange = (original: number, newValue: number) => {
    if (original === 0) return 0;
    return ((newValue - original) / original) * 100;
  };

  const handleOpenVolumeModal = (
    exerciseId: string,
    setIndex: number,
    currentWeight: number,
    currentReps: number,
  ) => {
    setSelectedSetData({
      exerciseId,
      setIndex,
      weight: currentWeight,
      reps: currentReps,
    });
    setSimulatedWeight(currentWeight);
    setSimulatedReps(currentReps);
    setShowVolumeModal(true);
  };

  const renderVolumeButton = (exerciseId: string, setIndex: number) => {
    const prevSet = getPreviousSet(exerciseId, setIndex);
    if (!prevSet || !prevSet.weight || !prevSet.reps) return null;

    const weight = Number(prevSet.weight);
    const reps = Number(prevSet.reps);
    if (isNaN(weight) || isNaN(reps) || weight === 0 || reps === 0) return null;

    return (
      <TouchableOpacity
        style={styles.volumeButton}
        onPress={() => {
          handleOpenVolumeModal(exerciseId, setIndex, weight, reps);
        }}
      >
        <MaterialIcons name="trending-up" size={18} color="#4CAF50" />
      </TouchableOpacity>
    );
  };

  useEffect(() => {
    const handlePreviousValues = async () => {
      const key = `previousWorkoutValues_${cycleItemId}`;
      if (previousWorkoutValues) {
        try {
          await AsyncStorage.setItem(
            key,
            JSON.stringify(previousWorkoutValues),
          );
        } catch (error) {
          console.error("Failed to save previous workout values", error);
        }
      } else {
        try {
          const stored = await AsyncStorage.getItem(key);
          if (stored) {
            setStoredPreviousValues(JSON.parse(stored));
          }
        } catch (error) {
          console.error("Failed to load previous workout values", error);
        }
      }
    };
    handlePreviousValues();
  }, [previousWorkoutValues, cycleItemId]);

  useEffect(() => {
    const loadCompletedSets = async () => {
      try {
        const savedSets = await AsyncStorage.getItem(
          `completedSets_${cycleItemId}`,
        );
        if (savedSets) {
          setCompletedSets(new Set(JSON.parse(savedSets)));
        }
      } catch (error) {
        console.error("Failed to load completed sets", error);
      } finally {
        setIsLoaded(true);
      }
    };
    loadCompletedSets();
  }, [cycleItemId]);

  useEffect(() => {
    if (!isLoaded) return;

    try {
      AsyncStorage.setItem(
        `completedSets_${cycleItemId}`,
        JSON.stringify(Array.from(completedSets)),
      );
    } catch (error) {
      console.error("Failed to save completed sets", error);
    }

    setWorkingOut(completedSets.size > 0);

    if (completedSets.size > 0) {
      const newActiveWorkoutState = {
        microId,
        cycleItemId,
        workoutName: workoutData.name,
      };

      if (
        !activeWorkout ||
        activeWorkout.cycleItemId !== cycleItemId ||
        activeWorkout.microId !== microId
      ) {
        setActiveWorkout(newActiveWorkoutState);
      }
    } else {
      if (activeWorkout) {
        setActiveWorkout(null);
      }
    }
  }, [completedSets, isLoaded, cycleItemId, microId]);

  const areAllSetsCompleted = (exerciseId: string) => {
    const isUnilateral = getUnilateral(exerciseId);
    const targetSets = getTargetSets(exerciseId);
    const numberOfSets =
      typeof targetSets === "number"
        ? targetSets
        : parseInt(targetSets, 10) || 0;
    const actualNumberOfSets = isUnilateral ? numberOfSets * 2 : numberOfSets;

    for (let i = 0; i < actualNumberOfSets; i++) {
      const setKey = `${exerciseId}-${i}`;
      if (!completedSets.has(setKey)) {
        return false;
      }
    }
    return true;
  };

  const toggleExercise = (exerciseId: string) => {
    setExpandedExercises((prev) => {
      const newSet = new Set(prev);

      if (newSet.has(exerciseId)) {
        newSet.delete(exerciseId);
      } else {
        newSet.clear();
        newSet.add(exerciseId);
      }

      return newSet;
    });
  };

  const openExercise = (exerciseId: string) => {
    setExpandedExercises((prev) => {
      const newSet = new Set(prev);
      newSet.clear();
      newSet.add(exerciseId);
      return newSet;
    });
  };

  const closeExercise = (exerciseId: string) => {
    setExpandedExercises((prev) => {
      const newSet = new Set(prev);
      newSet.delete(exerciseId);
      return newSet;
    });
  };

  const toggleMoreOptions = () => {
    isExpanded ? setIsExpanded(false) : setIsExpanded(true);
  };

  const toggleSetDone = (exerciseId: string, setIndex: number) => {
    const setKey = `${exerciseId}-${setIndex}`;
    setCompletedSets((prev) => {
      const newSet = new Set(prev);

      if (newSet.has(setKey)) {
        newSet.delete(setKey);
      } else {
        newSet.add(setKey);
      }
      return newSet;
    });
  };

  const handleSkipWorkout = async () => {
    if (!skipWorkout) {
      Alert.alert("Erro", "Função de pular treino não encontrada no contexto.");
      return;
    }

    try {
      await skipWorkout(microId, workout.id, workout);

      await AsyncStorage.removeItem(`completedSets_${cycleItemId}`);
      setCompletedSets(new Set());

      if (onSkipSuccess) {
        onSkipSuccess();
      } else {
        Alert.alert("Sucesso", "Treino pulado com sucesso!");
      }
    } catch (error: any) {
      Alert.alert("Aviso", error.message || "Não foi possível pular o treino.");
    }
  };

  useEffect(() => {
    if (!isLoaded) return;

    fields.forEach((item, index) => {
      const exerciseId = item.exerciseId;
      const isExpanded = expandedExercises.has(exerciseId);
      const allDone = areAllSetsCompleted(exerciseId);

      if (isExpanded && allDone && !autoAdvancedRef.current.has(exerciseId)) {
        autoAdvancedRef.current.add(exerciseId);

        closeExercise(exerciseId);

        if (index < fields.length - 1) {
          const nextExerciseId = fields[index + 1].exerciseId;
          setTimeout(() => {
            openExercise(nextExerciseId);
          }, 300);
        }
      } else if (!allDone && autoAdvancedRef.current.has(exerciseId)) {
        autoAdvancedRef.current.delete(exerciseId);
      }
    });
  }, [completedSets, isLoaded]);

  const isSetDone = (exerciseId: string, setIndex: number) => {
    const setKey = `${exerciseId}-${setIndex}`;
    return completedSets.has(setKey);
  };

  const isExerciseExpanded = (exerciseId: string) => {
    return expandedExercises.has(exerciseId);
  };

  const getExerciseName = (exerciseId: string) => {
    const exerciseName = workoutData.workoutExercises?.find(
      (we: any) => we.exercise?.id === exerciseId,
    )?.exercise?.name;
    return exerciseName || `Exercício`;
  };

  const getExerciseImg = (exerciseId: string) => {
    const exerciseImg = workoutData.workoutExercises?.find(
      (we: any) => we.exercise?.id === exerciseId,
    )?.exercise?.imageURL;
    return exerciseImg || `Erro ao carregar imagem`;
  };

  const getTargetSets = (exerciseId: string) => {
    const targetSets = workoutData.workoutExercises?.find(
      (we: any) => we.exercise?.id === exerciseId,
    )?.targetSets;
    return targetSets || 0;
  };

  const getUnilateral = (exerciseId: string) => {
    if (unilateralOverrides[exerciseId] !== undefined) {
      return unilateralOverrides[exerciseId];
    }
    const workoutExercise = workoutData.workoutExercises?.find(
      (we: any) => we.exercise?.id === exerciseId,
    );
    if (!workoutExercise) return false;
    if (typeof (workoutExercise as any).is_unilateral === "boolean") {
      return (workoutExercise as any).is_unilateral as boolean;
    }
    return workoutExercise.exercise?.default_unilateral || false;
  };

  const toggleUnilateral = (
    exerciseId: string,
    exerciseIndex: number,
    targetSets: number,
  ) => {
    const currentIsUni = getUnilateral(exerciseId);
    const newIsUni = !currentIsUni;

    const currentSets = getValues(`exercises.${exerciseIndex}.sets`);
    if (currentSets && Array.isArray(currentSets)) {
      const newSets = [];
      if (newIsUni) {
        for (let i = 0; i < targetSets; i++) {
          const oldSet = currentSets[i] || {};
          let newWeight = oldSet.weight;
          if (
            newWeight !== undefined &&
            newWeight !== null &&
            newWeight.toString().trim() !== "" &&
            !isNaN(Number(newWeight))
          ) {
            newWeight = String(Number(newWeight) / 2);
          }
          newSets.push({ reps: oldSet.reps, weight: newWeight });
          newSets.push({ reps: oldSet.reps, weight: newWeight });
        }
      } else {
        for (let i = 0; i < targetSets; i++) {
          const oldSet = currentSets[i * 2] || {};
          let newWeight = oldSet.weight;
          if (
            newWeight !== undefined &&
            newWeight !== null &&
            newWeight.toString().trim() !== "" &&
            !isNaN(Number(newWeight))
          ) {
            newWeight = String(Number(newWeight) * 2);
          }
          newSets.push({ reps: oldSet.reps, weight: newWeight });
        }
      }
      setValue(`exercises.${exerciseIndex}.sets`, newSets);
    }

    setUnilateralOverrides((prev) => ({
      ...prev,
      [exerciseId]: newIsUni,
    }));
    setValue(`exercises.${exerciseIndex}.is_unilateral`, newIsUni);
  };

  const getPreviousSet = (exerciseId: string, setIndex: number) => {
    const effectivePreviousValues =
      previousWorkoutValues || storedPreviousValues;

    if (!effectivePreviousValues || !effectivePreviousValues.sets) return null;

    const previousSetsForExercise = (effectivePreviousValues.sets || [])
      .filter((s: any) => s.exercise?.id === exerciseId)
      .sort((a: any, b: any) => (a.position ?? 0) - (b.position ?? 0));

    if (previousSetsForExercise.length === 0) return null;

    const prevHadUniSets = previousSetsForExercise.some(
      (s: any) => s.side && s.side !== "both",
    );
    const prevWasUni =
      prevHadUniSets || (originalUnilateralRef.current[exerciseId] ?? false);
    const currentIsUni = getUnilateral(exerciseId);

    if (prevWasUni === currentIsUni) {
      return previousSetsForExercise[setIndex];
    }

    if (!prevWasUni && currentIsUni) {
      const prevIndex = Math.floor(setIndex / 2);
      const prevSet = previousSetsForExercise[prevIndex];
      if (!prevSet) return null;
      let newWeight = prevSet.weight;
      if (
        newWeight !== undefined &&
        newWeight !== null &&
        newWeight.toString().trim() !== "" &&
        !isNaN(Number(newWeight))
      ) {
        newWeight = String(Number(newWeight) / 2);
      }
      return { ...prevSet, weight: newWeight };
    }

    if (prevWasUni && !currentIsUni) {
      const prevIndex = setIndex * 2;
      const prevSet = previousSetsForExercise[prevIndex];
      if (!prevSet) return null;
      let newWeight = prevSet.weight;
      if (
        newWeight !== undefined &&
        newWeight !== null &&
        newWeight.toString().trim() !== "" &&
        !isNaN(Number(newWeight))
      ) {
        newWeight = String(Number(newWeight) * 2);
      }
      return { ...prevSet, weight: newWeight };
    }

    return null;
  };

  const handleApplyVolume = () => {
    if (!selectedSetData) return;

    const { exerciseId, setIndex } = selectedSetData;

    const exerciseFieldIndex = fields.findIndex(
      (field) => field.exerciseId === exerciseId,
    );

    if (exerciseFieldIndex === -1) return;

    setValue(
      `exercises.${exerciseFieldIndex}.sets.${setIndex}.weight`,
      String(simulatedWeight),
    );
    setValue(
      `exercises.${exerciseFieldIndex}.sets.${setIndex}.reps`,
      String(simulatedReps),
    );

    setShowVolumeModal(false);
  };

  useEffect(() => {
    if (expandedExercises.size === 0 && fields.length > 0) {
      const firstExerciseId = fields[0].exerciseId;
      openExercise(firstExerciseId);
    }
  }, [fields]);

  const handleRemovePress = (exerciseId: string) => {
    setExerciseToRemove(exerciseId);
    setRemoveAlertVisible(true);
  };

  const handleConfirmRemove = async () => {
    if (!exerciseToRemove) return;
    setRemoveAlertVisible(false);
    try {
      await onRemoveExercise(exerciseToRemove);
    } catch (err: any) {
      Alert.alert(
        "Erro",
        err.message || "Não foi possível remover o exercício.",
      );
    }
    setExerciseToRemove(null);
  };

  const handleReplacePress = (exerciseId: string) => {
    const targetSets = getTargetSets(exerciseId);
    setReplacementTargetSets(
      typeof targetSets === "number"
        ? targetSets
        : parseInt(String(targetSets), 10) || 3,
    );
    setExerciseToReplace(exerciseId);
    setShowReplaceSelector(true);
  };

  const handleSelectReplacement = (exercise: Exercise) => {
    setSelectedReplacement(exercise);
    setShowReplaceSelector(false);
    setShowReplaceForm(true);
  };

  const handleConfirmReplace = async (formData: {
    exerciseId: string;
    targetSets: number;
    is_unilateral: boolean;
  }) => {
    if (!exerciseToReplace) return;
    setShowReplaceForm(false);
    try {
      await onReplaceExercise(exerciseToReplace, formData);
    } catch (err: any) {
      Alert.alert(
        "Erro",
        err.message || "Não foi possível substituir o exercício.",
      );
    }
    setExerciseToReplace(null);
    setSelectedReplacement(null);
  };

  const handleDragEnd = async ({
    data,
    from,
    to,
  }: {
    data: any[];
    from: number;
    to: number;
  }) => {
    if (from === to) return;
    if (move) {
      move(from, to);
    }
    const orderedIds = data.map((item) => item.exerciseId);
    try {
      await onReorderExercises(orderedIds);
    } catch (err: any) {
      Alert.alert(
        "Erro",
        err.message || "Não foi possível reordenar os exercícios.",
      );
    }
  };

  const renderExerciseItem = ({
    item,
    drag,
    isActive,
    getIndex,
  }: RenderItemParams<any>) => {
    const index = getIndex() ?? 0;
    const exerciseId = item.exerciseId;
    const isExpanded = isExerciseExpanded(exerciseId);
    const isUnilateral = getUnilateral(exerciseId);
    const targetSets = getTargetSets(exerciseId);
    const numberOfSets =
      typeof targetSets === "number"
        ? targetSets
        : parseInt(targetSets, 10) || 0;

    const actualNumberOfSets = isUnilateral ? numberOfSets * 2 : numberOfSets;

    const completedSetsCount = Array.from({
      length: actualNumberOfSets,
    }).filter((_, setIndex) => isSetDone(exerciseId, setIndex)).length;

    const allSetsCompleted = completedSetsCount === actualNumberOfSets;

    return (
      <ScaleDecorator activeScale={1.02}>
        <View
          style={[
            isActive && {
              opacity: 0.9,
              backgroundColor: themas.Colors.alternativeBlocks,
              borderRadius: 8,
            },
          ]}
        >
          <TouchableOpacity
            onPress={() => toggleExercise(exerciseId)}
            onLongPress={drag}
            disabled={isActive}
            delayLongPress={150}
            activeOpacity={0.7}
          >
            <View style={styles.infoHeaderExercise}>
              <Image
                source={{ uri: getExerciseImg(exerciseId) }}
                style={[styles.img, allSetsCompleted && styles.imgExerciseDone]}
                resizeMode="cover"
              />
              <View style={[styles.nameAndSetsWrapp, { flex: 1 }]}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      flex: 1,
                      flexWrap: "wrap",
                    }}
                  >
                    <AppText
                      style={[
                        styles.exerciseName,
                        allSetsCompleted && styles.textCompleted,
                      ]}
                    >
                      {getExerciseName(exerciseId)}
                    </AppText>

                    {allSetsCompleted && (
                      <View style={styles.badgeDone}>
                        <AppText style={styles.badgeDoneText}>FEITO</AppText>
                      </View>
                    )}
                  </View>

                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    {(previousNotesMap?.[exerciseId]?.length ?? 0) > 0 && (
                      <TouchableOpacity
                        onPress={(e) => {
                          e.stopPropagation();
                          setHistoryNotesModal({
                            exerciseName: getExerciseName(exerciseId),
                            notes: previousNotesMap![exerciseId],
                          });
                        }}
                        style={styles.historyNoteButton}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <MaterialIcons
                          name="sticky-note-2"
                          size={18}
                          color={themas.Colors.secondary}
                        />
                      </TouchableOpacity>
                    )}

                    <ExerciseOptionsMenu
                      onRemove={() => handleRemovePress(exerciseId)}
                      onReplace={() => handleReplacePress(exerciseId)}
                      triggerStyle={{ padding: 6 }}
                    />
                  </View>
                </View>

                <AppText
                  style={[
                    styles.targetSets,
                    allSetsCompleted && styles.textCompleted,
                  ]}
                >
                  {`${completedSetsCount}/${actualNumberOfSets} concluídos`}
                  {isUnilateral && ` (${actualNumberOfSets} lados)`}
                </AppText>

                <TouchableOpacity
                  onPress={(e) => {
                    e.stopPropagation();
                    toggleUnilateral(exerciseId, index, numberOfSets);
                  }}
                  style={[
                    styles.unilateralToggle,
                    isUnilateral && styles.unilateralToggleActive,
                  ]}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialIcons
                    name="swap-horiz"
                    size={14}
                    color={isUnilateral ? "#fff" : themas.Colors.gray}
                  />
                  <AppText
                    style={[
                      styles.unilateralToggleText,
                      isUnilateral && styles.unilateralToggleTextActive,
                    ]}
                  >
                    {isUnilateral ? "Unilateral" : "Bilateral"}
                  </AppText>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
          <View style={styles.infoHeaderExerciseNotes}>
            {isExpanded && (
              <View style={styles.teste}>
                <Controller
                  control={control}
                  name={`exercises.${index}.notes`}
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      placeholder="Notas..."
                      placeholderTextColor={themas.Colors.lightGray}
                      cursorColor={themas.Colors.secondary}
                      onBlur={() => {
                        onBlur();
                        if (onSaveExerciseNote) {
                          onSaveExerciseNote(exerciseId, value ?? "");
                        }
                      }}
                      onChangeText={onChange}
                      value={value}
                      keyboardType="default"
                      style={styles.notes}
                    />
                  )}
                />
                <View style={styles.headerSets}>
                  <View style={styles.columnSeries}>
                    <AppText style={styles.setRepsWeight}>Séries</AppText>
                  </View>
                  <View style={styles.columnKg}>
                    <AppText style={styles.setRepsWeight}>Kg</AppText>
                  </View>
                  <View style={styles.columnReps}>
                    <AppText style={styles.setRepsWeight}>Reps</AppText>
                  </View>
                  <View style={styles.columnAction} />
                </View>
                {Array.from({ length: actualNumberOfSets }).map(
                  (_, setIndex) => {
                    const isUnilateralSet = isUnilateral;
                    const isRightSide = isUnilateralSet && setIndex % 2 === 0;
                    const isLeftSide = isUnilateralSet && setIndex % 2 === 1;

                    const realSetIndex = isUnilateralSet
                      ? Math.floor(setIndex / 2)
                      : setIndex;

                    const isDone = isSetDone(exerciseId, setIndex);

                    const setsColor = (index: number) => {
                      return index % 2 === 0
                        ? themas.Colors.background
                        : themas.Colors.alternativeBlocks;
                    };

                    const prevSet = getPreviousSet(exerciseId, setIndex);
                    const formatValue = (val: any) => {
                      if (val === undefined || val === null || val === "")
                        return "—";
                      const num = Number(val);
                      return isNaN(num) ? String(val) : String(num);
                    };

                    const placeholderWeight = formatValue(prevSet?.weight);
                    const placeholderReps = formatValue(prevSet?.reps);

                    const volumeButton = renderVolumeButton(
                      exerciseId,
                      setIndex,
                    );
                    const hasVolumeButton = volumeButton !== null;

                    return (
                      <View
                        key={`${setIndex}-${placeholderWeight}-${placeholderReps}`}
                      >
                        <View
                          style={[
                            styles.setRow,
                            isDone
                              ? styles.isDoneLine
                              : { backgroundColor: setsColor(setIndex) },
                          ]}
                        >
                          <View style={styles.columnSeries}>
                            <View style={styles.setNumberContainer}>
                              {hasVolumeButton && (
                                <View style={styles.invisibleVolumeButton} />
                              )}
                              <AppText
                                style={[
                                  styles.setLabel,
                                  isUnilateralSet
                                    ? isRightSide
                                      ? styles.setUniRight
                                      : styles.setUniLeft
                                    : null,
                                ]}
                              >
                                {isUnilateralSet
                                  ? isRightSide
                                    ? "D"
                                    : "E"
                                  : realSetIndex + 1}
                              </AppText>
                              {volumeButton}
                            </View>
                          </View>

                          <View style={styles.columnKg}>
                            <Controller
                              control={control}
                              name={`exercises.${index}.sets.${setIndex}.weight`}
                              render={({
                                field: { onChange, onBlur, value },
                              }) => (
                                <TextInput
                                  placeholder={placeholderWeight}
                                  placeholderTextColor={themas.Colors.gray}
                                  cursorColor={themas.Colors.secondary}
                                  onBlur={onBlur}
                                  onChangeText={onChange}
                                  value={String(value ?? "")}
                                  keyboardType="numeric"
                                  style={styles.inputRepsWeight}
                                  selectTextOnFocus={true}
                                />
                              )}
                            />
                          </View>

                          <View style={styles.columnReps}>
                            <Controller
                              control={control}
                              name={`exercises.${index}.sets.${setIndex}.reps`}
                              render={({
                                field: { onChange, onBlur, value },
                              }) => (
                                <TextInput
                                  placeholder={placeholderReps}
                                  placeholderTextColor={themas.Colors.gray}
                                  cursorColor={themas.Colors.secondary}
                                  onBlur={onBlur}
                                  onChangeText={onChange}
                                  value={String(value ?? "")}
                                  keyboardType="numeric"
                                  style={styles.inputRepsWeight}
                                  selectTextOnFocus={true}
                                />
                              )}
                            />
                          </View>

                          <View style={styles.columnAction}>
                            <TouchableOpacity
                              style={[
                                styles.doneButton,
                                isDone && styles.alternativeDoneButton,
                              ]}
                              onPress={() => {
                                const weightPath = `exercises.${index}.sets.${setIndex}.weight`;
                                const repsPath = `exercises.${index}.sets.${setIndex}.reps`;

                                const currentWeight = getValues(weightPath);
                                const currentReps = getValues(repsPath);

                                if (
                                  (!currentWeight || currentWeight === "") &&
                                  prevSet?.weight !== undefined
                                ) {
                                  setValue(
                                    weightPath,
                                    String(Number(prevSet.weight)),
                                  );
                                }

                                if (
                                  (!currentReps || currentReps === "") &&
                                  prevSet?.reps !== undefined
                                ) {
                                  setValue(
                                    repsPath,
                                    String(Number(prevSet.reps)),
                                  );
                                }

                                toggleSetDone(exerciseId, setIndex);
                              }}
                            >
                              <MaterialIcons
                                name="done"
                                size={24}
                                color={themas.Colors.text}
                              />
                            </TouchableOpacity>
                          </View>
                        </View>
                        {errors.exercises?.[index]?.sets?.[setIndex]?.reps && (
                          <AppText style={{}}>
                            {
                              errors.exercises[index].sets[setIndex].reps
                                .message
                            }
                          </AppText>
                        )}
                        {errors.exercises?.[index]?.sets?.[setIndex]
                          ?.weight && (
                          <AppText style={{}}>
                            {
                              errors.exercises[index].sets[setIndex].weight
                                .message
                            }
                          </AppText>
                        )}
                      </View>
                    );
                  },
                )}
              </View>
            )}
          </View>
        </View>
      </ScaleDecorator>
    );
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={[styles.container, { flex: 1 }]}>
        <DraggableFlatList
          data={fields}
          keyExtractor={(item) => item.id}
          renderItem={renderExerciseItem}
          onDragEnd={handleDragEnd}
          scrollEnabled={true}
          activationDistance={10}
          contentContainerStyle={{ paddingBottom: 32 }}
          ListHeaderComponent={
            <View style={{ marginBottom: 16 }}>
              {onBack && (
                <View style={styles.backAndTitleWrapp}>
                  <BackAndTitle
                    title={`${workoutName ?? "Treino"}${isEditMode ? " (Editando)" : ""}`}
                    onBack={onBack}
                  />
                </View>
              )}
              {workoutImageUrl && (
                <Image
                  source={{ uri: workoutImageUrl }}
                  style={{
                    width: "100%",
                    height: 200,
                    borderRadius: 12,
                    marginBottom: 16,
                  }}
                  resizeMode="cover"
                  fadeDuration={0}
                />
              )}
            </View>
          }
          ListFooterComponent={
            <View style={styles.actionContainer}>
              <Button
                text={isEditMode ? "ATUALIZAR TREINO" : "FINALIZAR TREINO"}
                onPress={handleSubmit(async (data: any) => {
                  const changed = Object.entries(unilateralOverrides).filter(
                    ([id, val]) => originalUnilateralRef.current[id] !== val,
                  );
                  if (changed.length > 0) {
                    const exercises = (workoutData.workoutExercises || []).map(
                      (we: any) => ({
                        exerciseId: we.exercise.id,
                        targetSets: we.targetSets,
                        is_unilateral:
                          unilateralOverrides[we.exercise.id] ??
                          we.is_unilateral ??
                          we.exercise?.default_unilateral ??
                          false,
                      }),
                    );
                    try {
                      await updateExerciseUnilateral(workoutId, exercises);
                    } catch (err) {
                      console.error("Erro ao atualizar unilateral:", err);
                    }
                  }
                  return onSubmit(data);
                })}
                styleButton={styles.buttonMain}
                loading={loadingForm}
              />

              <View style={styles.moreOptionsContainer}>
                <TouchableOpacity
                  onPress={toggleMoreOptions}
                  style={styles.moreOptionsButton}
                  activeOpacity={0.7}
                >
                  <AppText style={styles.moreOptionsText}>
                    {isExpanded ? "MENOS OPÇÕES" : "MAIS OPÇÕES"}
                  </AppText>
                  <MaterialIcons
                    name={
                      isExpanded ? "keyboard-arrow-up" : "keyboard-arrow-down"
                    }
                    size={20}
                    color={themas.Colors.secondary}
                  />
                </TouchableOpacity>

                {isExpanded && (
                  <TouchableOpacity
                    style={styles.skipButton}
                    activeOpacity={0.7}
                    onPress={handleSkipWorkout}
                    disabled={loadingForm}
                  >
                    <MaterialIcons
                      name="skip-next"
                      size={20}
                      color={themas.Colors.red}
                    />
                    <AppText style={styles.skipButtonText}>
                      PULAR TREINO
                    </AppText>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          }
        />

        <Modal
          visible={showVolumeModal}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setShowVolumeModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <AppText style={styles.modalTitle}>
                  Calculadora de Volume
                </AppText>
                <TouchableOpacity
                  style={styles.modalCloseButton}
                  onPress={() => setShowVolumeModal(false)}
                >
                  <MaterialIcons
                    name="close"
                    size={24}
                    color={themas.Colors.text}
                  />
                </TouchableOpacity>
              </View>

              {selectedSetData && (
                <>
                  <View style={styles.modalExerciseInfo}>
                    <AppText style={styles.modalExerciseName}>
                      Série {selectedSetData.setIndex + 1} -{" "}
                      {getExerciseName(selectedSetData.exerciseId)}
                    </AppText>
                  </View>

                  <View style={styles.modalSimulationContainer}>
                    <View style={styles.modalInputRow}>
                      <View style={styles.modalInputGroup}>
                        <AppText style={styles.modalInputLabel}>
                          Peso (kg)
                        </AppText>
                        <TextInput
                          style={styles.modalInput}
                          value={String(simulatedWeight)}
                          onChangeText={(text) => {
                            const num = parseFloat(text);
                            if (!isNaN(num) && num > 0) {
                              setSimulatedWeight(num);
                            } else if (text === "") {
                              setSimulatedWeight(0);
                            }
                          }}
                          keyboardType="numeric"
                          placeholder="Peso"
                          placeholderTextColor={themas.Colors.gray}
                        />
                      </View>

                      <View style={styles.modalInputGroup}>
                        <AppText style={styles.modalInputLabel}>
                          Repetições
                        </AppText>
                        <TextInput
                          style={styles.modalInput}
                          value={String(simulatedReps)}
                          onChangeText={(text) => {
                            const num = parseInt(text);
                            if (!isNaN(num) && num > 0) {
                              setSimulatedReps(num);
                            } else if (text === "") {
                              setSimulatedReps(0);
                            }
                          }}
                          keyboardType="numeric"
                          placeholder="Reps"
                          placeholderTextColor={themas.Colors.gray}
                        />
                      </View>
                    </View>

                    {(() => {
                      const originalVolume = calculateVolume(
                        selectedSetData.weight,
                        selectedSetData.reps,
                      );
                      const newVolume = calculateVolume(
                        simulatedWeight,
                        simulatedReps,
                      );
                      const status = getVolumeStatus(originalVolume, newVolume);
                      const difference = newVolume - originalVolume;
                      const percentageChange = getPercentageChange(
                        originalVolume,
                        newVolume,
                      );

                      let statusColor = themas.Colors.gray;
                      let percentageText = "0%";

                      if (status === "increase") {
                        statusColor = "#4CAF50";
                        percentageText = `+${percentageChange.toFixed(1)}%`;
                      } else if (status === "decrease") {
                        statusColor = "#F44336";
                        percentageText = `${percentageChange.toFixed(1)}%`;
                      }

                      return (
                        <View
                          style={[
                            styles.modalVolumeResult,
                            { borderColor: statusColor },
                          ]}
                        >
                          <View style={styles.modalVolumeHeader}>
                            <AppText style={styles.modalVolumeLabel}>
                              Volume
                            </AppText>
                            <AppText
                              style={[
                                styles.modalPercentageBadge,
                                { backgroundColor: statusColor },
                              ]}
                            >
                              {percentageText}
                            </AppText>
                          </View>
                          <AppText
                            style={[
                              styles.modalVolumeValue,
                              { color: statusColor },
                            ]}
                          >
                            {simulatedWeight}kg × {simulatedReps} = {newVolume}
                          </AppText>
                          {difference !== 0 && (
                            <AppText
                              style={[
                                styles.modalVolumeDifference,
                                { color: statusColor },
                              ]}
                            >
                              {difference > 0 ? "+" : ""}
                              {difference}
                            </AppText>
                          )}
                        </View>
                      );
                    })()}

                    <View style={styles.modalButtonRow}>
                      <TouchableOpacity
                        style={[styles.modalButton, styles.modalCancelButton]}
                        onPress={() => setShowVolumeModal(false)}
                      >
                        <AppText style={styles.modalCancelButtonText}>
                          OK
                        </AppText>
                      </TouchableOpacity>

                      {(() => {
                        const originalVolume = calculateVolume(
                          selectedSetData?.weight || 0,
                          selectedSetData?.reps || 0,
                        );
                        const newVolume = calculateVolume(
                          simulatedWeight,
                          simulatedReps,
                        );
                        const status = getVolumeStatus(
                          originalVolume,
                          newVolume,
                        );

                        let applyColor = themas.Colors.secondary;
                        if (status === "increase") {
                          applyColor = "#4CAF50";
                        } else if (status === "decrease") {
                          applyColor = "#F44336";
                        }

                        return (
                          <TouchableOpacity
                            style={[
                              styles.modalButton,
                              styles.modalApplyButton,
                              { backgroundColor: applyColor },
                            ]}
                            onPress={handleApplyVolume}
                          >
                            <AppText style={styles.modalApplyButtonText}>
                              APLICAR
                            </AppText>
                          </TouchableOpacity>
                        );
                      })()}
                    </View>
                  </View>
                </>
              )}
            </View>
          </View>
        </Modal>

        {removeAlertVisible && (
          <CustomAlertTwoOptions
            visible={removeAlertVisible}
            title="Remover exercício?"
            message={`Deseja remover "${getExerciseName(exerciseToRemove ?? "")}" do treino? Isso reflete em todos os microciclos.`}
            buttonTextOne="Remover"
            buttonTextTwo="Cancelar"
            onPress={handleConfirmRemove}
            onClose={() => {
              setRemoveAlertVisible(false);
              setExerciseToRemove(null);
            }}
          />
        )}

        <Modal
          visible={showReplaceSelector}
          animationType="slide"
          transparent={false}
          onRequestClose={() => {
            setShowReplaceSelector(false);
            setExerciseToReplace(null);
          }}
        >
          <ExerciseSelector
            onSelect={handleSelectReplacement}
            onBack={() => {
              setShowReplaceSelector(false);
              setExerciseToReplace(null);
            }}
            title="Substituir por..."
          />
        </Modal>

        <Modal
          visible={showReplaceForm}
          animationType="slide"
          transparent={true}
          onRequestClose={() => {
            setShowReplaceForm(false);
            setSelectedReplacement(null);
          }}
        >
          <AddExerciseForm
            selectedExercise={selectedReplacement}
            defaultTargetSets={replacementTargetSets}
            onClose={() => {
              setShowReplaceForm(false);
              setSelectedReplacement(null);
            }}
            onSubmit={handleConfirmReplace}
          />
        </Modal>

        <Modal
          visible={!!historyNotesModal}
          animationType="fade"
          transparent={true}
          onRequestClose={() => setHistoryNotesModal(null)}
        >
          <View style={styles.historyModalOverlay}>
            <View style={styles.historyModalContent}>
              <View style={styles.historyModalHeader}>
                <MaterialIcons
                  name="sticky-note-2"
                  size={22}
                  color={themas.Colors.secondary}
                />
                <AppText style={styles.historyModalTitle} numberOfLines={2}>
                  Notas anteriores - {historyNotesModal?.exerciseName}
                </AppText>
              </View>

              <ScrollView style={styles.historyModalList}>
                {historyNotesModal?.notes.map((item, idx) => (
                  <View
                    key={`${item.microCycleId}-${idx}`}
                    style={styles.historyNoteCard}
                  >
                    <AppText style={styles.historyNoteMicroTitle}>
                      {item.microCycleName}
                    </AppText>
                    <AppText style={styles.historyNoteText}>
                      {item.notes}
                    </AppText>
                  </View>
                ))}
              </ScrollView>

              <TouchableOpacity
                style={styles.historyModalCloseButton}
                onPress={() => setHistoryNotesModal(null)}
              >
                <AppText style={styles.historyModalCloseText}>Fechar</AppText>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </View>
    </GestureHandlerRootView>
  );
};
