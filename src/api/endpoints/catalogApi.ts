import { httpClient, unwrapApi } from '../httpClient'
import type { StudentGroup, StudentGroupMember } from '@/types/admin'
import type { Subject, Topic } from '@/types/question'

export const catalogApi = {
  getSubjects: () => unwrapApi<Subject[]>(httpClient.get('/api/subjects')),

  createSubject: (payload: { name: string; description?: string | null }) =>
    unwrapApi<Subject>(httpClient.post('/api/subjects', payload)),

  getTopicsBySubject: (subjectId: number) =>
    unwrapApi<Topic[]>(httpClient.get(`/api/subjects/${subjectId}/topics`)),

  createTopic: (subjectId: number, payload: { name: string; description?: string | null }) =>
    unwrapApi<Topic>(httpClient.post(`/api/subjects/${subjectId}/topics`, payload)),

  getGroups: () => unwrapApi<StudentGroup[]>(httpClient.get('/api/groups')),

  createGroup: (payload: { name: string; description?: string | null }) =>
    unwrapApi<StudentGroup>(httpClient.post('/api/groups', payload)),

  updateGroup: (groupId: number, payload: { name: string; description?: string | null }) =>
    unwrapApi<StudentGroup>(httpClient.put(`/api/groups/${groupId}`, payload)),

  deleteGroup: (groupId: number) => unwrapApi<string>(httpClient.delete(`/api/groups/${groupId}`)),

  getGroupMembers: (groupId: number) =>
    unwrapApi<StudentGroupMember[]>(httpClient.get(`/api/groups/${groupId}/members`)),

  addGroupMembers: (groupId: number, userIds: number[]) =>
    unwrapApi<StudentGroupMember[]>(httpClient.post(`/api/groups/${groupId}/members`, { userIds })),

  removeGroupMember: (groupId: number, userId: number) =>
    unwrapApi<string>(httpClient.delete(`/api/groups/${groupId}/members/${userId}`)),
}
