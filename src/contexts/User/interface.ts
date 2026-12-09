export interface iContextUserProps {
  children: React.ReactNode;
}

export interface Credentials {
  email: string;
  password: string;
}

export interface iDataRegister {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface iDataLogin {
  email: string;
  password: string;
}

export interface iResponse {
  token: string;
  refreshToken?: string;
  user: iUserResponse;
}

export interface iUserResponse {
  email: string;
  name: string;
  id: string;
}

export interface iUser extends iUserResponse {
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface iUserContext {
  loading: boolean;
  registerUser: (data: iDataRegister) => Promise<void>;
  login: (data: iDataLogin) => Promise<void>;
  logout: () => void;
  loadingForm: boolean;
}

export interface MicroCycle {
  id: string;
  microCycleName: string;
  createdAt: string | Date;
  trainingDays: number;
  user: iUser;
  volumes?: any;
  notes?: string;
  cycleItems?: CycleItems[];
}

export interface PreviousExerciseNote {
  microCycleId: string;
  microCycleName: string;
  workoutName: string;
  notes: string;
  createdAt: string;
}

export interface CycleItems {
  microCycle?: MicroCycle;
  id: string;
  position: number;
  completedAt?: string | Date;
  createdAt: string | Date;
  workout: Workout;
  sets: Set[];
  isSkipped: boolean;
  notesMap?: Record<string, string>;
  previousNotesMap?: Record<string, PreviousExerciseNote[]>;
}

export interface Workout {
  id: string;
  name: string;
  workoutExercises: WorkoutExercise[];
  volume: Volume;
  createdAt: string | Date;
}

export interface WorkoutExercise {
  id: string;
  position?: number;
  targetSets: number;
  exercise: Exercise;
  is_unilateral?: boolean;
}

export interface Exercise {
  id: string;
  name: string;
  imageURL: string;
  description: string;
  resistanceType: string;
  primaryMuscle: string;
  secondaryMuscle: string[];
  default_unilateral: boolean;
}

export interface ExerciseResponse {
  data: Exercise[];
  page: number;
  lastPage: number;
  total: number;
  limit: number;
}

export interface Set {
  id: string;
  reps: number;
  weight: string;
  side: "both" | "left" | "right";
  position?: number;
  exercise: Exercise;
}

export interface Volume {
  id: string;
  entries: VolumeEntry[];
}

export interface VolumeEntry {
  id: string;
  muscleGroup: string;
  volume: number;
  sets: number;
}

export type WorkoutExerciseWithSets = WorkoutExercise & { sets?: Set[] };

export type WorkoutWithSets = Omit<
  Workout,
  "workoutExercises" | "createdAt"
> & {
  workoutExercises: WorkoutExerciseWithSets[];
  isSkipped: boolean;
  createdAt: string | Date;
  workoutId?: string;
};

export interface MesoCycle {
  id: string;
  macroCycleName: string;
  startDate: string;
  endDate: string;
  microQuantity: number;
  microCycles: MicroCycle[];
}

export interface SetInput {
  reps: number;
  weight: number;
}

export interface ExerciseInput {
  exerciseId: string;
  sets: SetInput[];
  notes?: string;
}

export interface RecordWorkoutInput {
  exercises: ExerciseInput[];
}

export interface iCreateMesoCycle {
  macroCycleName: string;
  startDate: Date | string;
  endDate: Date | string;
  microQuantity: number;
}

export interface iCreateMicroCycle {
  microCycleName: string;
  trainingDays: number;
}

export interface ExerciseTarget {
  exerciseId: string;
  targetSets: number;
  is_unilateral: boolean;
}

export interface ExerciseInCreateAndPatch {
  exercises: ExerciseTarget[];
}

export interface iCreateWorkout {
  name: string;
  exercises: ExerciseInCreateAndPatch["exercises"];
}

export type iPatchWorkout = Partial<iCreateWorkout>;

export type LegPriority = "Quadríceps (Total)" | "Posterior de Coxa (Total)";

export interface ExerciseModification {
  workoutName: string;
  action: "replace" | "remove" | "add";
  fromExercise?: string;
  toExercise?: string;
}

export interface newMesoWithAI {
  createNewWorkout: boolean;
  modifications?: ExerciseModification[];
  maxSetsPerMicroCycle?: number;
  legPriority?: LegPriority;
}

export interface WorkoutResponse {
  data: WorkoutWithSets[];
  page: number;
  lastPage: number;
  total: number;
  limit: number;
}

export interface ActiveWorkout {
  microId: string;
  cycleItemId: string;
  workoutName: string;
}

export type UserContextData = {
  token: string | null;
  user: iUserResponse | null;
  volumes: number;
  workoutsRevision: number;
  refreshWorkoutsData?: () => Promise<void>;
  loading: boolean;
  loadingForm: boolean;
  login: (creds: Credentials) => Promise<void>;
  logout: () => Promise<void>;
  registerUser: (data: iDataRegister) => Promise<void>;
  getAllWorkouts: (page?: number, limit?: number) => Promise<WorkoutResponse>;
  getAllMesoCycles: () => Promise<MesoCycle[]>;
  getAllMicroCycles: () => Promise<MicroCycle[]>;
  getMesoCycleByID: (mesoID: string) => Promise<MesoCycle>;
  getMicroCycleByID: (microID: string) => Promise<any>;
  saveWorkout: (
    microID: string,
    workoutID: string,
    workoutData: any,
    isEdit: boolean,
  ) => Promise<any>;
  createMesoCycle: (payload: any) => Promise<iCreateMesoCycle>;
  createMicroCycle: (payload: any) => Promise<MicroCycle>;
  addMicroInMeso: (mesoID: string, microID: string) => Promise<any>;
  deleteCycles: (cycle: string, cycleID: string) => Promise<void>;
  getAllExercise: (
    page?: number,
    limit?: number,
    filters?: string,
  ) => Promise<ExerciseResponse>;
  createWorkout: (payload: iCreateWorkout) => Promise<any>;
  addWorkoutInMicro: (microID: string, workoutID: string) => Promise<any>;
  updateWorkoutOrder: (
    microCycleID: string,
    orderedIds: string[],
  ) => Promise<void>;
  addExerciseInWorkout: (
    payload: ExerciseInCreateAndPatch,
    workoutID: string,
  ) => Promise<any>;
  updateExerciseUnilateral: (
    workoutID: string,
    exercises: {
      exerciseId: string;
      targetSets: number;
      is_unilateral: boolean;
    }[],
  ) => Promise<any>;
  adjustVolume: (mesoID: string, payload: newMesoWithAI) => Promise<any>;
  editCycles: (cycle: string, cycleID: string, payload: any) => Promise<any>;
  skipWorkout: (
    microID: string,
    workoutID: string,
    workoutData: any,
  ) => Promise<any>;
  activeWorkout: ActiveWorkout | null;
  setActiveWorkout: (workout: ActiveWorkout | null) => void;
  updateUser: (data: {
    name?: string;
    email?: string;
  }) => Promise<iUserResponse>;
  updatePassword: (payload: {
    currentPassword: string;
    newPassword: string;
  }) => Promise<void>;
  removeExerciseFromWorkout: (
    microCycleId: string,
    workoutId: string,
    workoutExerciseId: string,
  ) => Promise<void>;
  replaceExerciseInWorkout: (
    microCycleId: string,
    workoutId: string,
    workoutExerciseId: string,
    payload: {
      newExerciseId: string;
      targetSets: number;
      is_unilateral?: boolean;
    },
  ) => Promise<any>;
  reorderExercisesInWorkout: (
    microCycleId: string,
    workoutId: string,
    orderedWorkoutExerciseIds: string[],
  ) => Promise<void>;
  modifyWorkoutInMicro: (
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
  ) => Promise<any>;
  upsertExerciseNote: (
    microCycleId: string,
    workoutId: string,
    exerciseId: string,
    notes: string | null,
  ) => Promise<{ notesMap: Record<string, string> }>;
};
