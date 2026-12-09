import React, { createContext, useState, useEffect, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import api, {
  TOKEN_STORAGE,
  USER_STORAGE,
  REFRESH_TOKEN_STORAGE,
  ACTIVE_WORKOUT_STORAGE,
  registerLogoutCallback,
} from "@/services/api";
import { navigate } from "@/navigation/RootNavigation";
import {
  UserContextData,
  iDataRegister,
  Credentials,
  iUserResponse,
  iResponse,
  MicroCycle,
  CycleItems,
  Set,
  WorkoutExercise,
  WorkoutExerciseWithSets,
  WorkoutWithSets,
  MesoCycle,
  iCreateMesoCycle,
  iCreateWorkout,
  ExerciseInCreateAndPatch,
  ExerciseResponse,
  newMesoWithAI,
  WorkoutResponse,
} from "./interface";
import { AxiosError } from "axios";
import { Alert } from "react-native";

export const UserContext = createContext<UserContextData>(
  {} as UserContextData,
);

type Props = { children: ReactNode };

export const AuthProvider = ({ children }: Props) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<iUserResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingForm, setLoadingForm] = useState(false);
  const [volumes, setVolumes] = useState<number>(0);
  const [workoutsRevision, setWorkoutsRevision] = useState<number>(0);
  const [activeWorkout, setActiveWorkoutState] = useState<any | null>(null);

  useEffect(() => {
    registerLogoutCallback(logout);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const storedToken = await AsyncStorage.getItem(TOKEN_STORAGE);
        const storedUser = await AsyncStorage.getItem(USER_STORAGE);
        const storedActiveWorkout = await AsyncStorage.getItem(
          ACTIVE_WORKOUT_STORAGE,
        );

        if (storedToken && storedUser) {
          setToken(storedToken);
          const parsedUser = JSON.parse(storedUser);
          setUser(parsedUser);
          api.defaults.headers.common["Authorization"] =
            `Bearer ${storedToken}`;
          await getTotalVolume(parsedUser.id);
        }

        if (storedActiveWorkout) {
          setActiveWorkoutState(JSON.parse(storedActiveWorkout));
        }
      } catch (err) {
        console.warn("Erro carregando dados:", err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const getTotalVolume = async (userId: string) => {
    try {
      const { data } = await api.get(`/workout/${userId}`);
      let totalExecutedSeries = 0;
      (data.data ?? []).forEach((cycleItem: CycleItems) => {
        totalExecutedSeries += (cycleItem.sets ?? []).length;
      });
      setVolumes(totalExecutedSeries);
    } catch (error) {
      console.warn("Erro ao buscar o volume total:", error);
    }
  };

  //      -------------- Auth --------------
  const requireUser = () => {
    if (!user) throw new Error("Usuário não autenticado");
    return user;
  };

  const assertUser = () => {
    if (!user) throw new Error("Usuário não autenticado");
  };

  //        -------------- USER --------------

  const registerUser = async (data: iDataRegister): Promise<void> => {
    setLoadingForm(true);
    try {
      const { confirmPassword, ...payload } = data;
      await api.post("/user", payload);
      navigate("BottomRoutes", { screen: "Create" });
    } catch (err) {
      const currentError = err as AxiosError;
      const message =
        (currentError.response?.data as string) || "Algo deu errado!";
      Alert.alert("Erro!", message);
    } finally {
      setLoadingForm(false);
    }
  };

  const updateUser = async (data: {
    name?: string;
    email?: string;
  }): Promise<iUserResponse> => {
    const currentUser = requireUser();

    setLoadingForm(true);
    try {
      const { data: updated } = await api.patch<iUserResponse>(
        `/user/${currentUser.id}`,
        data,
      );

      const newUser = { ...currentUser, ...updated };

      setUser(newUser);
      await AsyncStorage.setItem(USER_STORAGE, JSON.stringify(newUser));

      return newUser;
    } catch (err) {
      const currentError = err as AxiosError;
      const msg =
        currentError?.response?.data ||
        currentError?.message ||
        "Erro ao atualizar perfil";
      throw new Error(String(msg));
    } finally {
      setLoadingForm(false);
    }
  };

  const updatePassword = async (payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<void> => {
    const currentUser = requireUser();

    setLoadingForm(true);
    try {
      await api.patch(`/user/${currentUser.id}/password`, payload);
    } catch (err) {
      const currentError = err as AxiosError;
      const msg =
        currentError?.response?.data ||
        currentError?.message ||
        "Erro ao atualizar senha";
      throw new Error(String(msg));
    } finally {
      setLoadingForm(false);
    }
  };

  const login = async ({ email, password }: Credentials) => {
    setLoadingForm(true);
    try {
      const { data } = await api.post<iResponse>("/login", {
        email,
        password,
      });

      const { token, refreshToken, user } = data;

      if (!token || !user) throw new Error("Resposta inválida do servidor");

      await AsyncStorage.setItem(TOKEN_STORAGE, token);
      await AsyncStorage.setItem(USER_STORAGE, JSON.stringify(user));
      if (refreshToken) {
        await AsyncStorage.setItem(REFRESH_TOKEN_STORAGE, refreshToken);
      }

      api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
      setToken(token);
      setUser(user);
      await getTotalVolume(user.id);

      navigate("BottomRoutes", { screen: "Create" });
    } catch (err: any) {
      const currentError = err as AxiosError;
      const msg =
        currentError?.response?.data || err?.message || "Erro ao logar";
      throw new Error(String(msg));
    } finally {
      setLoadingForm(false);
    }
  };

  const setActiveWorkout = async (workout: any | null) => {
    setActiveWorkoutState(workout);
    try {
      if (workout) {
        await AsyncStorage.setItem(
          ACTIVE_WORKOUT_STORAGE,
          JSON.stringify(workout),
        );
      } else {
        await AsyncStorage.removeItem(ACTIVE_WORKOUT_STORAGE);
      }
    } catch (error) {
      console.error("Failed to persist active workout:", error);
    }
  };

  const logout = async () => {
    setLoadingForm(true);
    try {
      await AsyncStorage.multiRemove([
        TOKEN_STORAGE,
        USER_STORAGE,
        REFRESH_TOKEN_STORAGE,
        ACTIVE_WORKOUT_STORAGE,
      ]);
      setToken(null);
      setUser(null);
      setActiveWorkoutState(null);
      delete api.defaults.headers.common["Authorization"];
    } catch (err) {
      console.warn("Erro no logout:", err);
    } finally {
      setLoadingForm(false);
    }
  };

  //        -------------- MACRO --------------
  const getAllMesoCycles = async (): Promise<MesoCycle[]> => {
    assertUser();

    try {
      const { data } = await api.get("/macrocycle");

      return data || [];
    } catch (err: any) {
      const currentError = err as AxiosError;
      if (currentError.response?.status === 404) {
        return [];
      }
      const msg =
        currentError?.response?.data ||
        err?.message ||
        "Erro ao carregar Mesos Ciclo";
      throw new Error(String(msg));
    }
  };

  const getMesoCycleByID = async (mesoID: string): Promise<MesoCycle> => {
    assertUser();

    try {
      const { data } = await api.get(`/macrocycle/${mesoID}`);
      return data;
    } catch (err: any) {
      const currentError = err as AxiosError;
      let errorData = currentError?.response?.data;
      console.error(
        "Erro completo ao carregar Meso Ciclo:",
        JSON.stringify(currentError, null, 2),
      );

      if (typeof errorData === "object" && errorData !== null) {
        errorData = JSON.stringify(errorData, null, 2);
      }
      const msg =
        errorData ||
        currentError?.message ||
        currentError?.name ||
        "Erro desconhecido ao carregar Meso Ciclo";
      throw new Error(String(msg));
    }
  };

  const createMesoCycle = async (payload: any): Promise<iCreateMesoCycle> => {
    assertUser();
    setLoadingForm(true);
    try {
      const { data } = await api.post("/macrocycle", payload);
      return data;
    } catch (err: any) {
      const currentError = err as AxiosError;
      const msg =
        currentError?.response?.data ||
        err?.message ||
        "Erro ao criar Meso Ciclo";
      throw new Error(String(msg));
    } finally {
      setLoadingForm(false);
    }
  };

  const adjustVolume = async (mesoID: string, payload: newMesoWithAI) => {
    assertUser();
    setLoadingForm(true);
    try {
      const data = await api.post(
        `/macrocycle/${mesoID}/generate-next`,
        payload,
      );
      return data;
    } catch (err: any) {
      const currentError = err as AxiosError;
      const msg =
        currentError?.response?.data ||
        err?.message ||
        "Erro ao ajustar o volume";
      throw new Error(String(msg));
    } finally {
      setLoadingForm(false);
    }
  };

  const deleteCycles = async (cycle: string, cycleID: string) => {
    assertUser();
    setLoadingForm(true);
    try {
      await api.delete(`/${cycle}/${cycleID}`);
      await refreshWorkoutsData();
    } catch (err: any) {
      const currentError = err as AxiosError;
      const msg =
        currentError?.response?.data || err?.message || "Erro ao deletar Ciclo";
      throw new Error(String(msg));
    } finally {
      setLoadingForm(false);
    }
  };

  const editCycles = async (cycle: string, cycleID: string, payload: any) => {
    assertUser();
    setLoadingForm(true);
    try {
      const { data } = await api.patch(`/${cycle}/${cycleID}`, payload);
      return data;
    } catch (err: any) {
      const currentError = err as AxiosError;
      let errorData = currentError?.response?.data;

      if (typeof errorData === "object" && errorData !== null) {
        errorData = JSON.stringify(errorData, null, 2);
      }
      const msg = errorData || currentError?.message || "Erro ao Editar Ciclo";
      throw new Error(String(msg));
    } finally {
      setLoadingForm(false);
    }
  };

  //        -------------- MICRO --------------
  const getMicroCycleByID = async (microID: string): Promise<MicroCycle> => {
    assertUser();
    try {
      const { data } = await api.get(`/microcycle/${microID}`);
      return data;
    } catch (err: any) {
      const currentError = err as AxiosError;
      let errorData = currentError?.response?.data;

      if (typeof errorData === "object" && errorData !== null) {
        errorData = JSON.stringify(errorData, null, 2);
      }
      const msg =
        errorData || currentError?.message || "Erro ao carregar Micro Ciclo";
      throw new Error(String(msg));
    }
  };

  const getAllMicroCycles = async (): Promise<MicroCycle[]> => {
    assertUser();

    try {
      const { data } = await api.get("/microcycle");

      return data;
    } catch (err: any) {
      const currentError = err as AxiosError;
      if (currentError.response?.status === 404) {
        return [];
      }
      const msg =
        currentError?.response?.data ||
        err?.message ||
        "Erro ao carregar Micros Ciclo";
      throw new Error(String(msg));
    }
  };

  const createMicroCycle = async (payload: any): Promise<MicroCycle> => {
    assertUser();
    setLoadingForm(true);
    try {
      const { data } = await api.post("/microcycle", payload);
      return data;
    } catch (err: any) {
      const currentError = err as AxiosError;
      const msg =
        currentError?.response?.data ||
        err?.message ||
        "Erro ao criar Micro Ciclo";
      throw new Error(String(msg));
    } finally {
      setLoadingForm(false);
    }
  };

  const addMicroInMeso = async (
    mesoID: string,
    microID: string,
  ): Promise<any> => {
    assertUser();
    setLoadingForm(true);
    try {
      const { data } = await api.patch(
        `/macrocycle/${mesoID}/micro/${microID}`,
      );
      return data;
    } catch (err: any) {
      const currentError = err as AxiosError;
      const msg =
        currentError?.response?.data ||
        err?.message ||
        "Erro ao adicionar micro ciclo ao meso ciclo";
      throw new Error(String(msg));
    } finally {
      setLoadingForm(false);
    }
  };

  const updateWorkoutOrder = async (
    microCycleID: string,
    orderedIds: string[],
  ) => {
    assertUser();
    try {
      await api.patch(`/microcycle/${microCycleID}/reorder`, { orderedIds });
    } catch (err: any) {
      const currentError = err as AxiosError;
      const msg =
        currentError?.response?.data ||
        err?.message ||
        "Erro ao reordenar treinos";
      throw new Error(String(msg));
    }
  };

  //        -------------- EXERCISE --------------
  const getAllExercise = async (
    page?: number,
    limit?: number,
    filters?: string,
  ): Promise<ExerciseResponse> => {
    assertUser();

    try {
      let url = "/exercise";

      const queryParams: string[] = [];

      if (page !== undefined && limit !== undefined) {
        queryParams.push(`page=${page}`, `limit=${limit}`);
      }

      if (filters) {
        queryParams.push(filters);
      }

      if (queryParams.length > 0) {
        url += `?${queryParams.join("&")}`;
      }

      const { data } = await api.get(url);
      return data;
    } catch (err: any) {
      const currentError = err as AxiosError;
      if (currentError.response?.status === 404) {
        return { data: [], page: 0, lastPage: 0, total: 0, limit: 0 };
      }
      const msg =
        currentError?.response?.data ||
        err?.message ||
        "Erro ao carregar Exercícios";
      throw new Error(String(msg));
    }
  };

  //        -------------- WORKOUT --------------
  const getAllWorkouts = async (
    page?: number,
    limit?: number,
  ): Promise<WorkoutResponse> => {
    const currentUser = requireUser();

    try {
      let url = `/workout/${currentUser.id}`;

      const queryParams: string[] = [];

      if (page !== undefined && limit !== undefined) {
        queryParams.push(`page=${page}`, `limit=${limit}`);
      }

      if (queryParams.length > 0) {
        url += `?${queryParams.join("&")}`;
      }

      const { data } = await api.get(url);

      const workouts: WorkoutWithSets[] = (data.data ?? []).map(
        (cycleItem: CycleItems) => {
          const workout = cycleItem.workout;

          const normalizedSets = (cycleItem.sets ?? []).map((set: Set) => ({
            ...set,
            exerciseId:
              (set as any).exercise?.id ?? (set as any).exerciseId ?? null,
          }));

          const workoutExercisesWithSets: WorkoutExerciseWithSets[] = (
            workout.workoutExercises || []
          )
            .slice()
            .sort(
              (a: WorkoutExercise, b: WorkoutExercise) =>
                (a.position ?? 0) - (b.position ?? 0),
            )
            .map((we: WorkoutExercise) => ({
              ...we,
              sets: normalizedSets
                .filter((st: any) => {
                  const setExerciseId =
                    (st as any).exercise?.id ?? (st as any).exerciseId;
                  return setExerciseId === we.exercise.id;
                })
                .sort(
                  (a: any, b: any) => (a.position ?? 0) - (b.position ?? 0),
                ),
            }));

          return {
            ...workout,
            id: cycleItem.id,
            workoutId: workout.id,
            createdAt: cycleItem.completedAt || cycleItem.createdAt,
            isSkipped: cycleItem.isSkipped,
            workoutExercises: workoutExercisesWithSets,
          };
        },
      );

      return { ...data, data: workouts };
    } catch (err: any) {
      const currentError = err as AxiosError;
      if (currentError.response?.status === 404) {
        return { data: [], page: 1, lastPage: 1, total: 0, limit: 5 };
      }
      const msg =
        currentError?.response?.data ||
        err?.message ||
        "Erro ao carregar Treinos";
      throw new Error(String(msg));
    }
  };

  const refreshWorkoutsData = async () => {
    try {
      if (user) {
        await getTotalVolume(user.id);
      }
    } catch (error) {
      console.warn("Erro ao atualizar dados:", error);
    } finally {
      setWorkoutsRevision((prev) => prev + 1);
    }
  };

  const saveWorkout = async (
    microID: string,
    workoutID: string,
    workoutData: any,
    isEdit: boolean = false,
  ): Promise<any> => {
    assertUser();
    setLoadingForm(true);
    try {
      const endpoint = isEdit
        ? `microcycle/${microID}/workouts/${workoutID}/edit`
        : `microcycle/${microID}/workouts/${workoutID}/record`;

      const { data } = await api.patch(endpoint, workoutData);

      await refreshWorkoutsData();

      return data;
    } catch (err: any) {
      const currentError = err as AxiosError;
      let errorData = currentError?.response?.data;

      if (typeof errorData === "object" && errorData !== null) {
        errorData = JSON.stringify(errorData);
      }

      const msg =
        errorData || err?.message || "Erro ao salvar o treino. Desculpa :(";
      throw new Error(String(msg));
    } finally {
      setLoadingForm(false);
    }
  };

  const createWorkout = async (payload: iCreateWorkout): Promise<any> => {
    assertUser();
    setLoadingForm(true);
    try {
      const { data } = await api.post("/workout", payload);
      return data;
    } catch (err: any) {
      const currentError = err as AxiosError;
      const msg =
        currentError?.response?.data || err?.message || "Erro ao criar treino";
      throw new Error(String(msg));
    } finally {
      setLoadingForm(false);
    }
  };

  const addWorkoutInMicro = async (
    microID: string,
    workoutID: string,
  ): Promise<any> => {
    assertUser();
    setLoadingForm(true);
    try {
      await api.patch(`/microcycle/${microID}/workouts/${workoutID}`);
    } catch (err: any) {
      const currentError = err as AxiosError;
      const msg =
        currentError?.response?.data ||
        err?.message ||
        "Erro ao adicionar treino no micro";
      throw new Error(String(msg));
    } finally {
      setLoadingForm(false);
    }
  };

  const addExerciseInWorkout = async (
    payload: ExerciseInCreateAndPatch,
    workoutID: string,
  ) => {
    assertUser();
    setLoadingForm(true);
    try {
      const { data } = await api.patch(`workout/${workoutID}`, payload);
      return data;
    } catch (err: any) {
      const currentError = err as AxiosError;
      const msg =
        currentError?.response?.data ||
        err?.message ||
        "Erro ao adicionar exercício no treino";
      throw new Error(String(msg));
    } finally {
      setLoadingForm(false);
    }
  };

  const removeExerciseFromWorkout = async (
    microCycleId: string,
    workoutId: string,
    workoutExerciseId: string,
  ): Promise<void> => {
    assertUser();
    try {
      await api.delete(
        `workout/micro-cycle/${microCycleId}/workout/${workoutId}/exercise/${workoutExerciseId}`,
      );
      await refreshWorkoutsData();
    } catch (err: any) {
      const currentError = err as AxiosError;
      const msg =
        currentError?.response?.data ||
        err?.message ||
        "Erro ao remover exercício do treino";
      throw new Error(String(msg));
    }
  };

  const replaceExerciseInWorkout = async (
    microCycleId: string,
    workoutId: string,
    workoutExerciseId: string,
    payload: {
      newExerciseId: string;
      targetSets: number;
      is_unilateral?: boolean;
    },
  ): Promise<any> => {
    assertUser();
    try {
      const { data } = await api.patch(
        `workout/micro-cycle/${microCycleId}/workout/${workoutId}/exercise/${workoutExerciseId}`,
        payload,
      );
      await refreshWorkoutsData();
      return data;
    } catch (err: any) {
      const currentError = err as AxiosError;
      const msg =
        currentError?.response?.data ||
        err?.message ||
        "Erro ao substituir exercício do treino";
      throw new Error(String(msg));
    }
  };

  const reorderExercisesInWorkout = async (
    microCycleId: string,
    workoutId: string,
    orderedWorkoutExerciseIds: string[],
  ): Promise<void> => {
    assertUser();
    try {
      await api.patch(
        `workout/micro-cycle/${microCycleId}/workout/${workoutId}/reorder-exercises`,
        { orderedWorkoutExerciseIds },
      );
      await refreshWorkoutsData();
    } catch (err: any) {
      const currentError = err as AxiosError;
      const msg =
        currentError?.response?.data ||
        err?.message ||
        "Erro ao reordenar exercícios do treino";
      throw new Error(String(msg));
    }
  };

  const modifyWorkoutInMicro = async (
    microCycleId: string,
    workoutId: string,
    payload: {
      cycleItemId?: string;
      operation:
        | { type: "REMOVE"; exerciseId: string }
        | {
            type: "REPLACE";
            oldExerciseId: string;
            newExerciseId: string;
            targetSets: number;
            is_unilateral?: boolean;
          }
        | { type: "REORDER"; orderedExerciseIds: string[] }
        | {
            type: "ADD";
            exerciseId: string;
            targetSets: number;
            is_unilateral?: boolean;
          };
    },
  ): Promise<any> => {
    assertUser();
    try {
      const { data } = await api.patch(
        `microcycle/${microCycleId}/workouts/${workoutId}/modify`,
        payload,
      );
      await refreshWorkoutsData();
      return data;
    } catch (err: any) {
      const currentError = err as AxiosError;
      const msg =
        currentError?.response?.data ||
        err?.message ||
        "Erro ao modificar treino no microciclo";
      throw new Error(String(msg));
    }
  };

  const updateExerciseUnilateral = async (
    workoutID: string,
    exercises: {
      exerciseId: string;
      targetSets: number;
      is_unilateral: boolean;
    }[],
  ) => {
    assertUser();
    try {
      const { data } = await api.patch(`workout/${workoutID}`, { exercises });
      return data;
    } catch (err: any) {
      const currentError = err as AxiosError;
      const msg =
        currentError?.response?.data ||
        err?.message ||
        "Erro ao atualizar unilateral do exercício";
      throw new Error(String(msg));
    }
  };

  const skipWorkout = async (
    microID: string,
    workoutID: string,
    workoutData: any,
  ): Promise<any> => {
    assertUser();
    setLoadingForm(true);
    try {
      const { data } = await api.patch(
        `microcycle/${microID}/workouts/${workoutID}/skip`,
        workoutData,
      );

      await refreshWorkoutsData();
      return data;
    } catch (err: any) {
      const currentError = err as AxiosError;
      let errorData = currentError?.response?.data;

      if (typeof errorData === "object" && errorData !== null) {
        errorData = JSON.stringify(errorData);
      }

      const msg =
        errorData || err?.message || "Erro ao salvar o treino. Desculpa :(";
      throw new Error(String(msg));
    } finally {
      setLoadingForm(false);
    }
  };

  const upsertExerciseNote = async (
    microCycleId: string,
    workoutId: string,
    exerciseId: string,
    notes: string | null,
  ) => {
    assertUser();
    const { data } = await api.patch(
      `/microcycle/${microCycleId}/workouts/${workoutId}/notes`,
      { exerciseId, notes },
    );
    return data;
  };

  return (
    <UserContext.Provider
      value={{
        token,
        user,
        volumes,
        workoutsRevision,
        refreshWorkoutsData,
        loading,
        loadingForm,
        login,
        registerUser,
        logout,
        getAllWorkouts,
        getAllMesoCycles,
        getAllMicroCycles,
        getMesoCycleByID,
        getMicroCycleByID,
        saveWorkout,
        createMesoCycle,
        createMicroCycle,
        addMicroInMeso,
        deleteCycles,
        getAllExercise,
        createWorkout,
        addWorkoutInMicro,
        addExerciseInWorkout,
        updateExerciseUnilateral,
        updateWorkoutOrder,
        adjustVolume,
        editCycles,
        skipWorkout,
        activeWorkout,
        setActiveWorkout,
        updateUser,
        updatePassword,
        removeExerciseFromWorkout,
        replaceExerciseInWorkout,
        reorderExercisesInWorkout,
        modifyWorkoutInMicro,
        upsertExerciseNote,
      }}
    >
      {children}
    </UserContext.Provider>
  );
};
