package com.guilhermejt.transportadora.service;

import com.guilhermejt.transportadora.exception.NaoEncontradoException;
import com.guilhermejt.transportadora.model.Veiculo;
import com.guilhermejt.transportadora.repository.VeiculoRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class VeiculoService {

    private final VeiculoRepository repository;

    public VeiculoService(VeiculoRepository repository) {
        this.repository = repository;
    }


    public void salvarVeiculo(Veiculo veiculo){
        repository.save(veiculo);
    }

    public List<Veiculo> getVeiculos(){
        return repository.findAll();
    }

    public Veiculo buscarVeiculo(Integer id){
        return repository.findById(id).orElseThrow(() -> new NaoEncontradoException("Veiculo não encontrado"));
    }

    public void excluirVeiculo(Integer id){
        repository.deleteById(id);
    }

    public void atualizarVeiculo(Integer id, Veiculo dadosNovos){
        Veiculo veiculo = repository.findById(id).orElseThrow(() -> new NaoEncontradoException("Veiculo não encontrado"));

        if(dadosNovos.getModelo() != null){
            veiculo.setModelo(dadosNovos.getModelo());
        }

        if(dadosNovos.getPlaca() != null){
            veiculo.setPlaca(dadosNovos.getPlaca());
        }

        repository.save(veiculo);

    }
}
