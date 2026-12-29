import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, X } from 'lucide-react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Badge } from '~/components/ui/badge';
import { useCreateSettlementMutation, useUpdateSettlementMutation } from './settlement-form-api';
import { useGetSettlementQuery } from '~/features/settlement-details/settlement-details-api';
import { settlementFormSchema, type SettlementFormData } from './settlement-form-models';
import { getExistingSettlementValues, getNewSettlementValues, toCreateSettlementRequest, toUpdateSettlementBody } from './settlement-form-values';
import { type GetSettlementResponse } from '~/features/settlement-details/settlement-details-models';
import { useAuthStore } from '~/stores/authStore';
import { getErrorMessage, isPreconditionFailed } from '~/lib/api-error';
import { formQueryOptions } from '~/lib/form-query';
import { Helmet } from 'react-helmet';
import { Loading } from '../loading/Loading';
import { Error } from '../error/Error';

export function SettlementForm() {
  const { settlementId = '' } = useParams<{ settlementId: string }>();
  const isEditMode = !!settlementId;

  const { data: settlement, isFetchedAfterMount, isSuccess, isFetching, refetch } = useGetSettlementQuery(settlementId, {
    ...formQueryOptions,
    enabled: isEditMode,
  });

  if (isEditMode && !isFetchedAfterMount)
    return <Loading />;

  if (isEditMode && !isSuccess)
    return <Error />;

  return (
    <SettlementFormFields
      key={settlement?.etag ?? settlementId}
      settlement={settlement}
      isReloading={isFetching}
      onReload={() => refetch()}
    />
  );
}

interface SettlementFormFieldsProps {
  settlement?: GetSettlementResponse;
  isReloading: boolean;
  onReload: () => void;
}

function SettlementFormFields({ settlement, isReloading, onReload }: SettlementFormFieldsProps) {
  const navigate = useNavigate();
  const { username } = useAuthStore();
  const isEditMode = !!settlement;

  const createMutation = useCreateSettlementMutation();
  const updateMutation = useUpdateSettlementMutation();

  const form = useForm<SettlementFormData>({
    resolver: zodResolver(settlementFormSchema),
    defaultValues: settlement ? getExistingSettlementValues(settlement) : getNewSettlementValues(username),
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'participants',
    keyName: 'key',
  });

  const onSubmit = (data: SettlementFormData) => {
    if (settlement) {
      const payload = {
        settlementId: settlement.id,
        etag: settlement.etag,
        body: toUpdateSettlementBody(data),
      };
      updateMutation.mutate(payload, {
        onSuccess: () => {
          navigate(`/settlements/${settlement.id}`);
        },
      });
    } else {
      createMutation.mutate(toCreateSettlementRequest(data), {
        onSuccess: (id) => {
          navigate(`/settlements/${id}`);
        },
      });
    }
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;
  const submitError = createMutation.error ?? updateMutation.error;

  return (
    <div className="min-h-screen bg-gradient-hero">
      <Helmet>
        <title>{isEditMode ? 'Edit Settlement' : 'Create Settlement'}</title>
      </Helmet>
      <div className="bg-white border-b border-border p-4">
        <div className="flex items-center gap-3">
          <Button 
            variant="ghost" 
            size="icon"
            aria-label={isEditMode ? 'Back to settlement' : 'Back to dashboard'}
            onClick={() => navigate(settlement ? `/settlements/${settlement.id}` : '/dashboard')}
            className="shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-xl font-bold text-foreground">
              {isEditMode ? 'Edit Settlement' : 'Create Settlement'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {isEditMode ? 'Update settlement details' : 'Set up a new expense settlement'}
            </p>
          </div>
        </div>
      </div>
      
      <form onSubmit={form.handleSubmit(onSubmit)} className="p-4 space-y-6">
        <Card className="shadow-card border-0">
          <CardHeader>
            <CardTitle>Settlement Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Settlement Name</Label>
              <Input
                id="name"
                type="text"
                placeholder="e.g., Weekend Trip, Dinner Split"
                {...form.register('name')}
                className="h-12 rounded-xl"
                disabled={isSubmitting}
              />
              {form.formState.errors.name && (
                <div className="text-destructive text-sm mt-1">
                  {form.formState.errors.name.message}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
        
        <Card className="shadow-card border-0">
          <CardHeader>
            <CardTitle>Participants</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {fields.map((field, index) => {
              const originalParticipant = settlement?.participants.find(p => p.id === field.id);
              
              const isCurrentUser = settlement
                ? !!originalParticipant && originalParticipant.id === settlement.claimedParticipantId
                : index === 0;
              
              const canRemove = fields.length > 1 && !isCurrentUser && !originalParticipant?.hasAnyExpenses;
              const error = form.formState.errors.participants?.[index]?.nickname;

              return (
                <div key={field.key}>
                  <div className="flex gap-2 items-center">
                    <div className="flex-1 relative">
                      <Input
                        type="text"
                        placeholder={`Participant ${index + 1} name`}
                        aria-label={`Participant ${index + 1} name`}
                        {...form.register(`participants.${index}.nickname`)}
                        className="h-12 rounded-xl"
                        disabled={isSubmitting}
                      />
                      {isCurrentUser && (
                        <Badge variant="secondary" className="absolute right-2 top-1/2 -translate-y-1/2 text-xs">
                          You
                        </Badge>
                      )}
                    </div>
                    {canRemove && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove participant ${index + 1}`}
                        onClick={() => remove(index)}
                        className="h-12 w-12 shrink-0"
                        disabled={isSubmitting}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                  {error && (
                    <div className="text-destructive text-sm mt-1">
                      {error.message}
                    </div>
                  )}
                </div>
              );
            })}
            <Button
              type="button"
              variant="secondary"
              onClick={() => append({ id: null, nickname: '' })}
              className="w-full h-12"
              disabled={isSubmitting}
            >
              <Plus className="mr-2 w-4 h-4" />
              Add Participant
            </Button>
          </CardContent>
        </Card>
        
        <Button 
          type="submit"
          disabled={isSubmitting}
          className="w-full h-14"
        >
          {isSubmitting 
            ? (isEditMode ? 'Updating...' : 'Creating...') 
            : (isEditMode ? 'Update Settlement' : 'Create Settlement')
          }
        </Button>
        
        {isPreconditionFailed(submitError) ? (
          <div className="text-center space-y-3" role="alert">
            <p className="text-destructive text-sm">
              Someone else changed this settlement while you were editing it. Load the latest version, then make your changes again.
            </p>
            <Button type="button" variant="secondary" onClick={onReload} disabled={isReloading}>
              Load latest version
            </Button>
          </div>
        ) : submitError && (
          <div className="text-destructive text-center mt-2 text-sm">
            {getErrorMessage(submitError)}
          </div>
        )}
      </form>
    </div>
  );
}
