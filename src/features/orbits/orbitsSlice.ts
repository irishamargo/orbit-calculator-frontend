import axios from "axios";
import { createAsyncThunk, createSlice, isAnyOf } from "@reduxjs/toolkit";
import type { RootState } from "../../app/store";
import { orbitApi } from "../../api/client";
import { mockOrbits } from "./mockOrbits";
import { fromApiOrbit, type Orbit } from "./types";

type ThunkConfig = { state: RootState; rejectValue: string };
type CreateDraftInput = { name: string; image?: File; video?: File };
type PublishDraftInput = {
  description: string | null;
  height: number | null;
  inclination: number | null;
};
type FeedInput = { id?: number; next?: boolean };
type OrbitListInput = { maxHeight: number; page: number };
type OrbitList = { items: Orbit[]; totalPages: number; source: "api" | "mock" };
const ORBIT_PAGE_SIZE = 10;

function errorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message)) return message.join(" ");
    if (typeof message === "string") return message;
  }
  return error instanceof Error ? error.message : "Не удалось выполнить запрос.";
}

function isOffline(error: unknown) {
  if (!axios.isAxiosError(error) || !error.response) return true;
  return [502, 503, 504].includes(error.response.status);
}

function mockList({ maxHeight, page }: OrbitListInput): OrbitList {
  const matches = mockOrbits
    .filter((orbit) => orbit.height !== null && orbit.height <= maxHeight)
    .sort((a, b) => a.height! - b.height! || a.id - b.id);
  const offset = (page - 1) * ORBIT_PAGE_SIZE;
  return {
    items: matches.slice(offset, offset + ORBIT_PAGE_SIZE),
    totalPages: Math.ceil(matches.length / ORBIT_PAGE_SIZE),
    source: "mock",
  };
}

function mockFeed({ id, next }: FeedInput) {
  const index = id ? Math.max(0, mockOrbits.findIndex((orbit) => orbit.id === id)) : -1;
  return mockOrbits[next ? (index + 1) % mockOrbits.length : Math.max(0, index)];
}

export const fetchOrbits = createAsyncThunk<
  OrbitList,
  OrbitListInput,
  ThunkConfig
>(
  "orbits/fetchList",
  async (input, { getState, rejectWithValue, signal }) => {
    if (import.meta.env.MODE === "pages") return mockList(input);
    try {
      const { data } = await orbitApi.api.getPublishedList(
        { ...input, limit: ORBIT_PAGE_SIZE },
        { signal },
      );
      return {
        items: data.data.map(fromApiOrbit),
        totalPages: Math.ceil(data.total / data.limit),
        source: "api",
      };
    } catch (error) {
      if (!getState().auth.user && isOffline(error)) {
        return mockList(input);
      }
      return rejectWithValue(errorMessage(error));
    }
  },
);

export const fetchFeedOrbit = createAsyncThunk<Orbit | null, FeedInput, ThunkConfig>(
  "orbits/fetchFeed",
  async (input, { getState, rejectWithValue }) => {
    if (import.meta.env.MODE === "pages") return mockFeed(input);
    try {
      const response = await orbitApi.api.getFeed({
        id: input.id,
        next: input.next,
      });
      return fromApiOrbit(response.data);
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) return null;
      if (!getState().auth.user && isOffline(error)) {
        return mockFeed(input);
      }
      return rejectWithValue(errorMessage(error));
    }
  },
);

export const fetchDraft = createAsyncThunk<Orbit | null, void, ThunkConfig>(
  "orbits/fetchDraft",
  async (_, { rejectWithValue }) => {
    try {
      const response = await orbitApi.api.getDraft();
      return fromApiOrbit(response.data);
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) return null;
      return rejectWithValue(errorMessage(error));
    }
  },
  {
    condition: (_, { getState }) => !getState().orbits.requests.fetchDraft,
  },
);

export const createDraft = createAsyncThunk<Orbit, CreateDraftInput, ThunkConfig>(
  "orbits/createDraft",
  async (input, { rejectWithValue }) => {
    try {
      const payload: { name: string; image?: File; video?: File } = {
        name: input.name,
      };
      if (input.image) payload.image = input.image;
      if (input.video) payload.video = input.video;
      const response = await orbitApi.api.createDraft(payload);
      return fromApiOrbit(response.data);
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  },
);

export const publishDraft = createAsyncThunk<Orbit, PublishDraftInput, ThunkConfig>(
  "orbits/publishDraft",
  async (input, { rejectWithValue }) => {
    try {
      const response = await orbitApi.api.publishDraft(input);
      return fromApiOrbit(response.data);
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  },
);

export const deleteOrbit = createAsyncThunk<number, number, ThunkConfig>(
  "orbits/deleteOrbit",
  async (id, { rejectWithValue }) => {
    try {
      await orbitApi.api.deletePublished({ id });
      return id;
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  },
);

export const setOrbitLike = createAsyncThunk<
  { id: number; liked: boolean; likeCount: number },
  { id: number; liked: boolean },
  ThunkConfig
>("orbits/setLike", async ({ id, liked }, { rejectWithValue }) => {
  try {
    const response = await orbitApi.api.setLike(
      { id },
      { liked: liked ? 1 : 0 },
    );
    return {
      id,
      liked,
      likeCount: response.data.likeCount ?? 0,
    };
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});

type OrbitsState = {
  items: Orbit[];
  feed: Orbit | null;
  draft: Orbit | null;
  maxHeight: number;
  appliedMaxHeight: number;
  currentPage: number;
  totalPages: number;
  catalogVersion: number;
  listRequestId?: string;
  feedRequestId?: string;
  loading: number;
  requests: Record<string, boolean>;
  error: string | null;
  dataSource: "api" | "mock";
};

const initialState: OrbitsState = {
  items: [],
  feed: null,
  draft: null,
  maxHeight: 40000,
  appliedMaxHeight: 40000,
  currentPage: 1,
  totalPages: 0,
  catalogVersion: 0,
  loading: 0,
  requests: {},
  error: null,
  dataSource: "api",
};

const allPending = [
  fetchOrbits.pending,
  fetchFeedOrbit.pending,
  fetchDraft.pending,
  createDraft.pending,
  publishDraft.pending,
  deleteOrbit.pending,
  setOrbitLike.pending,
];
const allFinished = [
  fetchOrbits.fulfilled,
  fetchOrbits.rejected,
  fetchFeedOrbit.fulfilled,
  fetchFeedOrbit.rejected,
  fetchDraft.fulfilled,
  fetchDraft.rejected,
  createDraft.fulfilled,
  createDraft.rejected,
  publishDraft.fulfilled,
  publishDraft.rejected,
  deleteOrbit.fulfilled,
  deleteOrbit.rejected,
  setOrbitLike.fulfilled,
  setOrbitLike.rejected,
];
const allRejected = [
  fetchDraft.rejected,
  createDraft.rejected,
  publishDraft.rejected,
  deleteOrbit.rejected,
  setOrbitLike.rejected,
];

const orbitsSlice = createSlice({
  name: "orbits",
  initialState,
  reducers: {
    setMaxHeight(state, action: { payload: number }) {
      state.maxHeight = action.payload;
    },
    applyMaxHeight(state, action: { payload: number }) {
      state.maxHeight = action.payload;
      state.appliedMaxHeight = action.payload;
      state.currentPage = 1;
      state.catalogVersion++;
    },
    setOrbitPage(state, action: { payload: number }) {
      state.currentPage = action.payload;
    },
    clearOrbitError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchOrbits.pending, (state, action) => {
        state.listRequestId = action.meta.requestId;
      })
      .addCase(fetchOrbits.fulfilled, (state, action) => {
        if (state.listRequestId !== action.meta.requestId) return;
        state.items = action.payload.items;
        state.dataSource = action.payload.source;
        state.totalPages = action.payload.totalPages;
        state.currentPage = Math.min(state.currentPage, Math.max(1, state.totalPages));
      })
      .addCase(fetchOrbits.rejected, (state, action) => {
        if (state.listRequestId === action.meta.requestId && action.payload) {
          state.items = [];
          state.totalPages = 0;
          state.error = action.payload;
        }
      })
      .addCase(fetchFeedOrbit.pending, (state, action) => {
        state.feedRequestId = action.meta.requestId;
        if (!action.meta.arg.next && state.feed?.id !== action.meta.arg.id) {
          state.feed = null;
        }
      })
      .addCase(fetchFeedOrbit.fulfilled, (state, action) => {
        if (state.feedRequestId === action.meta.requestId) state.feed = action.payload;
      })
      .addCase(fetchFeedOrbit.rejected, (state, action) => {
        if (state.feedRequestId === action.meta.requestId && action.payload) {
          state.error = action.payload;
        }
      })
      .addCase(fetchDraft.fulfilled, (state, action) => {
        state.draft = action.payload;
      })
      .addCase(createDraft.fulfilled, (state, action) => {
        state.draft = action.payload;
      })
      .addCase(publishDraft.fulfilled, (state) => {
        state.draft = null;
        state.catalogVersion++;
      })
      .addCase(deleteOrbit.fulfilled, (state, action) => {
        state.items = state.items.filter((orbit) => orbit.id !== action.payload);
        state.catalogVersion++;
        if (state.feed?.id === action.payload) state.feed = null;
      })
      .addCase(setOrbitLike.fulfilled, (state, action) => {
        const { id, liked, likeCount } = action.payload;
        state.items = state.items.map((orbit) =>
          orbit.id === id ? { ...orbit, isLiked: liked, likeCount } : orbit,
        );
        if (state.feed?.id === id) {
          state.feed = { ...state.feed, isLiked: liked, likeCount };
        }
      })
      .addMatcher(isAnyOf(...allPending), (state, action) => {
        state.loading += 1;
        state.error = null;
        state.requests[action.type.split("/")[1]] = true;
      })
      .addMatcher(isAnyOf(...allFinished), (state, action) => {
        state.loading = Math.max(0, state.loading - 1);
        state.requests[action.type.split("/")[1]] = false;
      })
      .addMatcher(
        isAnyOf(...allRejected),
        (state, action) => {
          if ("payload" in action && typeof action.payload === "string") {
            state.error = action.payload;
          }
        },
      );
  },
});

export const { applyMaxHeight, clearOrbitError, setMaxHeight, setOrbitPage } =
  orbitsSlice.actions;
export default orbitsSlice.reducer;
