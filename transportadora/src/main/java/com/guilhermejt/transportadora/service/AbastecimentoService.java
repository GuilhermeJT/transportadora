package com.guilhermejt.transportadora.service;

import com.guilhermejt.transportadora.exception.NaoEncontradoException;
import com.guilhermejt.transportadora.model.Abastecimento;
import com.guilhermejt.transportadora.repository.AbastecimentoRepository;
import org.springframework.stereotype.Service;

import org.springframework.data.domain.Sort;
import java.time.LocalDate;

import java.util.List;

@Service
public class AbastecimentoService {
    private final AbastecimentoRepository repository;

    public AbastecimentoService(AbastecimentoRepository repository) {
        this.repository = repository;
    }

    public Abastecimento saveAbastecimento(Abastecimento abastecimento){
        abastecimento.calcularTotal();

        return repository.save(abastecimento);
    }

    public List<Abastecimento> filtroAbastecimentos(LocalDate inicio, LocalDate fim, String placa){
        String p = (placa != null) ? placa.trim() : "";
        return repository.filtrar(inicio, fim, p);
    }

    public List<Abastecimento> getAbastecimentos(){
        return repository.findAll(Sort.by("data").ascending());
    }

    public Abastecimento getAbastecimento(Integer id){
        return repository.findById(id).orElseThrow(() -> new NaoEncontradoException("Abastecimento não encontrado"));
    }

    public void deleteAbastecimento(Integer id){
        repository.deleteById(id);
    }

    public Abastecimento updateAbastecimento(Integer id, Abastecimento dadosNovos){
        Abastecimento abastecimento = repository.findById(id).orElseThrow(() -> new NaoEncontradoException("Abastecimento não encontrado"));

        if(dadosNovos.getData() != null){
            abastecimento.setData(dadosNovos.getData());
        }

        if(dadosNovos.getEmpresa() != null){
            abastecimento.setEmpresa(dadosNovos.getEmpresa());
        }

        if(dadosNovos.getNf() != null){
            abastecimento.setNf(dadosNovos.getNf());
        }

        if(dadosNovos.getVeiculo() != null){
            abastecimento.setVeiculo(dadosNovos.getVeiculo());
        }

        if(dadosNovos.getKmOdometro() != null){
            abastecimento.setKmOdometro(dadosNovos.getKmOdometro());
        }

        if(dadosNovos.getLitros() != null){
            abastecimento.setLitros(dadosNovos.getLitros());
        }

        if(dadosNovos.getValorUni() != null){
            abastecimento.setValorUni(dadosNovos.getValorUni());
        }

        if(dadosNovos.getDesconto() != null){
            abastecimento.setDesconto(dadosNovos.getDesconto());
        }

        if(dadosNovos.getCondicao() != null){
            abastecimento.setCondicao(dadosNovos.getCondicao());
        }

        abastecimento.calcularTotal();


        return repository.save(abastecimento);
    }


}
