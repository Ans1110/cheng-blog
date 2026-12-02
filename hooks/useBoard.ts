"use client";

import type { BoardCollection, BoardMessage, BoardPage } from "@/types/board";
import type {
  CreateBoardCollectionInput,
  CreateBoardMessageInput,
  UpdateBoardCollectionInput,
} from "@/utils/validation";
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const API_URL = "/api/board";
/** Every message list lives under this key, one per collection filter. */
const MESSAGES = ["board"];
const COLLECTIONS = ["board-collections"];

type Envelope<T> = { success: boolean; data?: T; error?: string; message?: string };

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body: Envelope<T> = await res.json();
  if (!body.success || body.data === undefined) {
    // Rate-limit responses use `message` instead of `error`.
    throw new Error(body.error || body.message || "Request failed");
  }
  return body.data;
}

const json = (method: string, data: unknown): RequestInit => ({
  method,
  body: JSON.stringify(data),
  headers: { "Content-Type": "application/json" },
});

/** Which messages to list: everything, one collection (with its sub-collections), or the unfiled ones. */
export type BoardFilter = number | "all" | "unfiled";

const useBoardMessages = (filter: BoardFilter = "all") =>
  useInfiniteQuery({
    queryKey: [...MESSAGES, filter],
    queryFn: ({ pageParam }) => {
      const qs = new URLSearchParams();
      if (filter !== "all") qs.set("collection", String(filter));
      if (pageParam) qs.set("before", String(pageParam));
      const q = qs.toString();
      return request<BoardPage>(q ? `${API_URL}?${q}` : API_URL);
    },
    initialPageParam: null as number | null,
    getNextPageParam: (last) => last.nextCursor,
    // Keep the old bubbles on screen while another collection loads.
    placeholderData: keepPreviousData,
  });

/** Every message (up to 500), for drawing them all as stars. */
const useAllBoardMessages = () =>
  useQuery({
    queryKey: [...MESSAGES, "sky"],
    queryFn: () => request<BoardPage>(`${API_URL}?limit=500`).then((p) => p.items),
  });

const useBoardCollections = () =>
  useQuery({
    queryKey: COLLECTIONS,
    queryFn: () => request<{ collections: BoardCollection[]; unfiled: number }>(`${API_URL}/collections`),
  });

/** After any change, refetch the lists and the counts (both are small). */
function useRefresh() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: MESSAGES }),
      queryClient.invalidateQueries({ queryKey: COLLECTIONS }),
    ]);
}

const useCreateBoardMessage = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (data: CreateBoardMessageInput) => request<BoardMessage>(API_URL, json("POST", data)),
    onSuccess: refresh,
  });
};

const useMoveBoardMessage = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, collectionId }: { id: number; collectionId: number | null }) =>
      request(`${API_URL}/${id}`, json("PATCH", { collectionId })),
    onSuccess: refresh,
  });
};

const useDeleteBoardMessage = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: number) => request<number>(`${API_URL}/${id}`, { method: "DELETE" }),
    onSuccess: refresh,
  });
};

const useCreateBoardCollection = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (data: CreateBoardCollectionInput) =>
      request<BoardCollection>(`${API_URL}/collections`, json("POST", data)),
    onSuccess: refresh,
  });
};

const useUpdateBoardCollection = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateBoardCollectionInput }) =>
      request(`${API_URL}/collections/${id}`, json("PUT", data)),
    onSuccess: refresh,
  });
};

const useDeleteBoardCollection = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: number) => request(`${API_URL}/collections/${id}`, { method: "DELETE" }),
    onSuccess: refresh,
  });
};

export {
  useAllBoardMessages,
  useBoardCollections,
  useBoardMessages,
  useCreateBoardCollection,
  useCreateBoardMessage,
  useDeleteBoardCollection,
  useDeleteBoardMessage,
  useMoveBoardMessage,
  useUpdateBoardCollection,
};
