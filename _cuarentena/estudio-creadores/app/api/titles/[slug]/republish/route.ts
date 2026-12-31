import {revalidateTag} from 'next/cache';
import {owner,jsonBody,respond} from '@/lib/uploads/http';
import {TitleService} from '@/lib/media/title-service';
export async function POST(req:Request, props:{params: Promise<{slug:string}>}) {
  const params = await props.params;
  return respond(async()=>{const result=await new TitleService().lifecycle(await owner(req),params.slug,'republish',await jsonBody(req));revalidateTag('peliculas');return result;});
}
