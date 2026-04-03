import { api } from './api';
import type {
  RcaCause,
  RcaCauseLink,
  RcaIdea,
  RcaProblemsResponse,
  RcaIdeaStatus,
  RcaCategory,
  RcaSuggestionsResponse,
} from '../types';

export async function fetchRcaProblems(retroId: string) {
  return api.get<RcaProblemsResponse>(`/retros/${retroId}/rca/problems`);
}

export async function toggleCardRcaSelection(retroId: string, cardId: string) {
  return api.patch<{ cardId: string; selectedForRca: boolean }>(
    `/retros/${retroId}/rca/cards/${cardId}/selection`,
    {}
  );
}

export async function createCause(
  retroId: string,
  body: {
    problemCardId: string;
    text: string;
    position?: { x: number; y: number };
    categoryIds?: string[];
    processArea?: string;
    causeType?: string;
  }
) {
  return api.post<RcaCause>(`/retros/${retroId}/rca/causes`, body);
}

export async function updateCause(
  retroId: string,
  causeId: string,
  body: Partial<Pick<RcaCause, 'text' | 'position' | 'depth' | 'processArea' | 'causeType' | 'categoryIds'>>
) {
  return api.put<RcaCause>(`/retros/${retroId}/rca/causes/${causeId}`, body);
}

export async function deleteCause(retroId: string, causeId: string) {
  return api.delete<{ ok: boolean }>(`/retros/${retroId}/rca/causes/${causeId}`);
}

export async function createCauseLink(retroId: string, fromCauseId: string, toCauseId: string) {
  return api.post<RcaCauseLink>(`/retros/${retroId}/rca/cause-links`, { fromCauseId, toCauseId });
}

export async function deleteCauseLink(retroId: string, linkId: string) {
  return api.delete<{ ok: boolean }>(`/retros/${retroId}/rca/cause-links/${linkId}`);
}

export async function setCauseVote(retroId: string, causeId: string, value: 1 | -1) {
  return api.post<unknown>(`/retros/${retroId}/rca/cause-votes`, { causeId, value });
}

export async function createRcaIdea(retroId: string, causeId: string, text: string) {
  return api.post<RcaIdea>(`/retros/${retroId}/rca/ideas`, { causeId, text });
}

export async function updateRcaIdea(retroId: string, ideaId: string, body: { text?: string; status?: RcaIdeaStatus }) {
  return api.put<RcaIdea>(`/retros/${retroId}/rca/ideas/${ideaId}`, body);
}

export async function getCategories(retroId: string) {
  return api.get<RcaCategory[]>(`/retros/${retroId}/categories`);
}

export async function createCategory(
  retroId: string,
  body: { name: string; color: string; prompts?: string[]; orderIndex?: number }
) {
  return api.post<RcaCategory>(`/retros/${retroId}/categories`, body);
}

export async function updateCategory(
  retroId: string,
  categoryId: string,
  body: Partial<Pick<RcaCategory, 'name' | 'color' | 'prompts' | 'orderIndex'>>
) {
  return api.put<RcaCategory>(`/retros/${retroId}/categories/${categoryId}`, body);
}

export async function deleteCategory(retroId: string, categoryId: string) {
  return api.delete<{ ok: boolean }>(`/retros/${retroId}/categories/${categoryId}`);
}

export async function getCauseSuggestions(retroId: string, focusCauseChain: string[]) {
  return api.post<RcaSuggestionsResponse>(`/retros/${retroId}/rca/suggestions`, { focusCauseChain });
}

export async function getLatestCauseSuggestions(retroId: string, causeId: string) {
  return api.get<RcaSuggestionsResponse>(`/retros/${retroId}/rca/suggestions/${causeId}`);
}
